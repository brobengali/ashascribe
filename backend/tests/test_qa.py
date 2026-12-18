"""Automated Quality Assurance suite for AshaScribe backend clinical engine and API."""

import asyncio
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from pydantic import ValidationError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
import extractor  # noqa: E402
import main  # noqa: E402
from clinical_rules import evaluate_clinical_risk, resolve_self_corrections  # noqa: E402
from config import load_settings  # noqa: E402
from database import init_db  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from models import (  # noqa: E402
    ExtractRequest,
    FollowupUpdate,
    PatchFieldRequest,
    RxExtractRequest,
    RxSendRequest,
    VisitCreate,
)


def _run(coro):
    """Drive non-blocking coroutines without creating OS event-loop sockets."""
    try:
        while True:
            coro.send(None)
    except StopIteration as exc:
        return exc.value


class AshaScribeQATests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp_dir = tempfile.TemporaryDirectory()
        self._db_path = os.path.join(self._tmp_dir.name, "qa_test.db")
        self._env_patch = patch.dict(
            os.environ,
            {
                "DATABASE_PATH": self._db_path,
                "GEMINI_API_KEY": "",
                "BLOB_READ_WRITE_TOKEN": "",
                "VERCEL": "",
            },
            clear=False,
        )
        self._env_patch.start()
        init_db()

    def tearDown(self) -> None:
        self._env_patch.stop()
        self._tmp_dir.cleanup()

    def test_zero_key_health_and_seed_visits(self) -> None:
        h = main.health_check()
        self.assertEqual(h.status, "ok")
        self.assertEqual(h.mode, "rule_engine")
        self.assertFalse(h.gemini_configured)
        self.assertEqual(h.total_visits, 3)

    def test_demo_1_hinglish_self_correction_and_high_risk(self) -> None:
        res = _run(
            main.extract_endpoint(
                ExtractRequest(
                    transcript=(
                        "Sunita Devi, 6th month, nahi 7th month ANC visit, "
                        "BP thoda high tha 140 by 90, iron tablets de diye hain, "
                        "agle hafte PHC bhejna hai."
                    ),
                    language="Hinglish",
                )
            )
        )
        self.assertEqual(res.patient_name, "Sunita Devi")
        self.assertEqual(res.visit_type, "ANC")
        self.assertIn("7th month", res.gestation_or_age)
        self.assertNotIn("6th", res.gestation_or_age)
        self.assertIn("140/90", res.vitals_and_symptoms)
        self.assertEqual(res.risk_level, "HIGH_RISK")
        self.assertEqual(res.parser_mode, "rule_engine")
        self.assertEqual(res.missing_fields, [])

    def test_demo_2_kanglish_newborn_danger_signs(self) -> None:
        res = _run(
            main.extract_endpoint(
                ExtractRequest(
                    transcript=(
                        "Lakshmi avara magu 12 days old, fever ide mattu "
                        "feeding kammi aagide, urgent PHC doctor ge refer madbeku."
                    ),
                    language="Kanglish",
                )
            )
        )
        self.assertEqual(res.patient_name, "Baby of Lakshmi")
        self.assertEqual(res.visit_type, "Newborn")
        self.assertIn("12 days", res.gestation_or_age)
        self.assertEqual(res.risk_level, "HIGH_RISK")

    def test_demo_3_marathi_immunization_routine(self) -> None:
        res = _run(
            main.extract_endpoint(
                ExtractRequest(
                    transcript=(
                        "Pooja Patil, 4 months baby, Pentavalent vaccine dili aahe, "
                        "weight normal aahe, next month follow up."
                    ),
                    language="Marathi-English",
                )
            )
        )
        self.assertEqual(res.patient_name, "Pooja Patil")
        self.assertEqual(res.visit_type, "Immunization")
        self.assertEqual(res.vitals_and_symptoms, "Weight normal")
        self.assertEqual(res.risk_level, "ROUTINE")

    def test_missing_patient_name_prompts_per_language(self) -> None:
        for lang, expected_prompt in (
            ("Hinglish", "Patient ka naam kya hai?"),
            ("Kanglish", "Patient hesaru enu?"),
            ("Marathi-English", "Patient cha naav kay aahe?"),
        ):
            res = _run(
                main.extract_endpoint(
                    ExtractRequest(
                        transcript="7th month ANC visit, BP 120 by 80",
                        language=lang,
                    )
                )
            )
            self.assertIn("patient_name", res.missing_fields)
            self.assertEqual(res.missing_field_prompt, expected_prompt)

    def test_single_field_patch_preserves_rest_and_updates_risk(self) -> None:
        initial = _run(
            main.extract_endpoint(
                ExtractRequest(
                    transcript="Sunita Devi, 7th month ANC, BP 140 by 90",
                    language="Hinglish",
                )
            )
        )
        self.assertEqual(initial.risk_level, "HIGH_RISK")

        patched_name = _run(
            main.patch_field_endpoint(
                PatchFieldRequest(
                    current_record=initial.model_dump(),
                    correction_transcript="Name Sangeeta Devi hai",
                    language="Hinglish",
                )
            )
        )
        self.assertEqual(patched_name.updated_record["patient_name"], "Sangeeta Devi")
        self.assertEqual(patched_name.updated_record["risk_level"], "HIGH_RISK")

        patched_bp = _run(
            main.patch_field_endpoint(
                PatchFieldRequest(
                    current_record=patched_name.updated_record,
                    correction_transcript="BP 130 by 80 hai",
                    language="Hinglish",
                )
            )
        )
        self.assertIn("130/80", patched_bp.updated_record["vitals_and_symptoms"])
        self.assertEqual(patched_bp.updated_record["risk_level"], "ROUTINE")

    def test_clinical_safety_net_rules(self) -> None:
        self.assertEqual(
            evaluate_clinical_risk("Weight 2.1 kg", "newborn 5 days old", "Newborn")[0],
            "HIGH_RISK",
        )
        self.assertEqual(
            evaluate_clinical_risk("Edema / swelling", "ANC pedal edema", "ANC")[0],
            "HIGH_RISK",
        )
        self.assertEqual(
            evaluate_clinical_risk("Heavy bleeding", "ANC", "ANC")[0],
            "HIGH_RISK",
        )
        self.assertEqual(
            evaluate_clinical_risk("BP 118/76 mmHg", "7th month ANC", "ANC")[0],
            "ROUTINE",
        )

    def test_self_correction_resolver_variants(self) -> None:
        self.assertIn("8th month", resolve_self_corrections("7th month, sorry 8th month"))
        self.assertIn("140/90", resolve_self_corrections("120/80 nahi 140/90"))

    def test_blank_transcript_validation_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            ExtractRequest(transcript="    ", language="Hinglish")
        with self.assertRaises(ValidationError):
            PatchFieldRequest(
                current_record={},
                correction_transcript="   ",
                language="Hinglish",
            )

    def test_crud_csv_sanitization_and_404_handling(self) -> None:
        created = main.create_visit_endpoint(
            VisitCreate(
                patient_name="=CMD|'/C calc'!A0",
                visit_type="ANC",
                gestation_or_age="7th month",
                vitals_and_symptoms="+140/90",
                interventions_given="IFA given",
                risk_level="HIGH_RISK",
                risk_reason="Elevated BP",
                next_followup_date="2026-12-07",
                raw_transcript="@malicious",
                language="Hinglish",
            )
        )
        updated = main.update_followup_endpoint(
            FollowupUpdate(completed=True), visit_id=created.id
        )
        self.assertTrue(updated.followup_completed)

        csv_resp = main.export_visits_csv()
        self.assertIn("text/csv", csv_resp.media_type)
        self.assertIn("ashascribe_rch_register.csv", csv_resp.headers["content-disposition"])

        # Verify formula-injection neutralization directly across all dangerous prefixes
        self.assertEqual(main._safe_csv_cell("=CMD|'/C calc'!A0"), "'=CMD|'/C calc'!A0")
        self.assertEqual(main._safe_csv_cell("+140/90"), "'+140/90")
        self.assertEqual(main._safe_csv_cell("-140/90"), "'-140/90")
        self.assertEqual(main._safe_csv_cell("@malicious"), "'@malicious")
        self.assertEqual(main._safe_csv_cell("Sunita Devi"), "Sunita Devi")

        self.assertEqual(main.delete_visit_endpoint(visit_id=created.id)["status"], "deleted")
        with self.assertRaises(HTTPException) as ctx:
            main.delete_visit_endpoint(visit_id=created.id)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_vercel_runtime_defaults(self) -> None:
        with patch.dict(
            os.environ,
            {
                "VERCEL": "1",
                "VERCEL_PROJECT_PRODUCTION_URL": "ashascribe.vercel.app",
                "DATABASE_PATH": "",
                "CORS_ORIGINS": "",
            },
            clear=False,
        ):
            s = load_settings()
            self.assertEqual(s.database_path, "/tmp/ashascribe.db")
            self.assertIn("https://ashascribe.vercel.app", s.cors_origins)

    def test_gemini_null_sanitization_and_safety_net_override(self) -> None:
        fake_ai = {
            "patient_name": "Radha Devi",
            "visit_type": "ANC",
            "gestation_or_age": None,
            "vitals_and_symptoms": "BP 150/95 mmHg",
            "interventions_given": None,
            "risk_level": "ROUTINE",  # AI incorrectly marked ROUTINE
            "risk_reason": None,
            "next_followup_date": "invalid-date",
            "missing_fields": None,
            "regional_confirmation_reply": None,
        }
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=False):
            with patch.object(
                extractor,
                "_call_gemini_interaction",
                new=AsyncMock(return_value=(fake_ai, "gemini-3.5-flash-lite")),
            ):
                res = _run(
                    extractor.extract_visit(
                        "Radha Devi ANC BP 150 by 95", "Hinglish", "gemini-3.5-flash-lite"
                    )
                )
                # None values must never become literal "None"
                self.assertEqual(res["gestation_or_age"], "")
                self.assertEqual(res["interventions_given"], "")
                # Safety net must override ROUTINE -> HIGH_RISK
                self.assertEqual(res["risk_level"], "HIGH_RISK")
                self.assertIn("150/95", res["risk_reason"])
                self.assertRegex(res["next_followup_date"], r"^\d{4}-\d{2}-\d{2}$")
                self.assertTrue(res["regional_confirmation_reply"])

    def test_gemini_failure_falls_back_cleanly_to_rule_engine(self) -> None:
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=False):
            with patch.object(
                extractor,
                "_call_gemini_interaction",
                new=AsyncMock(return_value=(None, None)),
            ):
                res = _run(
                    extractor.extract_visit(
                        "Sunita Devi, 7th month ANC, BP 140 by 90", "Hinglish"
                    )
                )
                self.assertEqual(res["parser_mode"], "rule_engine")
                self.assertEqual(res["risk_level"], "HIGH_RISK")

    def test_rx_self_correction_and_shorthand_expansion(self) -> None:
        res = _run(
            main.extract_rx_endpoint(
                RxExtractRequest(
                    transcript=(
                        "Ramesh Kumar, 42 yrs male, fever and body ache. "
                        "Tab Paracetamol 500mg, nahi 650mg BD PC x 3 days. "
                        "Follow up next week."
                    ),
                    language="Hinglish",
                )
            )
        )
        self.assertEqual(res.parser_mode, "rule_engine")
        self.assertEqual(res.patient_name, "Ramesh Kumar")
        self.assertEqual(res.risk_level, "ROUTINE")
        self.assertTrue(len(res.medications) >= 1)
        med = res.medications[0]
        self.assertIn("Paracetamol", med.name)
        self.assertEqual(med.dose.lower().replace(" ", ""), "650mg")
        self.assertEqual(med.frequency_code, "BD")
        self.assertIn("Twice daily", med.frequency_english)
        self.assertIn("After food", med.timing_english)
        self.assertIn("3 days", med.duration)
        self.assertTrue(len(res.patient_regional_summary) > 10)

    def test_rx_pregnancy_contraindication_flags_high_risk(self) -> None:
        res = _run(
            main.extract_rx_endpoint(
                RxExtractRequest(
                    transcript=(
                        "Sunita Devi, 7th month ANC pregnant, headache and fever. "
                        "Tab Ibuprofen 400mg BD PC x 3 days."
                    ),
                    language="Hinglish",
                )
            )
        )
        self.assertEqual(res.risk_level, "HIGH_RISK")
        joined = " ".join(res.safety_warnings).lower()
        self.assertIn("pregnancy", joined)
        self.assertIn("ibuprofen", joined)

    def test_rx_pediatric_dose_and_missing_dose_checks(self) -> None:
        ped_res = _run(
            main.extract_rx_endpoint(
                RxExtractRequest(
                    transcript=(
                        "Aarav, 4 yrs child, weight 14 kg, fever. "
                        "Tab Paracetamol 650mg BD x 3 days."
                    ),
                    language="Hinglish",
                )
            )
        )
        self.assertEqual(ped_res.risk_level, "HIGH_RISK")
        self.assertTrue(any("pediatric" in w.lower() for w in ped_res.safety_warnings))

        missing_res = _run(
            main.extract_rx_endpoint(
                RxExtractRequest(
                    transcript="Meena Devi, 30 yrs female, Tab Azithromycin OD.",
                    language="Marathi-English",
                )
            )
        )
        warnings_text = " ".join(missing_res.safety_warnings).lower()
        self.assertIn("dose", warnings_text)
        self.assertIn("duration", warnings_text)

    def test_rx_send_token_and_pin_delivery_endpoints(self) -> None:
        extracted = _run(
            main.extract_rx_endpoint(
                RxExtractRequest(
                    transcript="Kavita, 28 yrs female, cough. Syr Cetirizine 5ml HS x 5 days.",
                    language="Kanglish",
                )
            )
        )
        saved = main.send_rx_endpoint(
            RxSendRequest(
                patient_name=extracted.patient_name or "Kavita",
                age_or_weight=extracted.age_or_weight,
                diagnosis_or_symptoms=extracted.diagnosis_or_symptoms,
                medications=extracted.medications,
                advice=extracted.advice,
                next_followup_date=extracted.next_followup_date,
                safety_warnings=extracted.safety_warnings,
                risk_level=extracted.risk_level,
                clinic_summary=extracted.clinic_summary,
                patient_regional_summary=extracted.patient_regional_summary,
                language=extracted.language,
                raw_transcript=extracted.raw_transcript,
                pin="4821",
            )
        )
        self.assertEqual(saved.pin, "4821")
        self.assertTrue(saved.rx_path.startswith("/rx/"))

        by_token = main.get_rx_by_token_endpoint(saved.token)
        self.assertEqual(by_token.token, saved.token)
        self.assertEqual(by_token.patient_name, "Kavita")

        by_pin = main.get_rx_by_pin_endpoint("4821")
        self.assertEqual(by_pin.token, saved.token)

        with self.assertRaises(HTTPException) as ctx_tok:
            main.get_rx_by_token_endpoint("nonexistent-token")
        self.assertEqual(ctx_tok.exception.status_code, 404)

        with self.assertRaises(HTTPException) as ctx_pin:
            main.get_rx_by_pin_endpoint("9999")
        self.assertEqual(ctx_pin.exception.status_code, 404)

    def test_rx_gemini_null_safety_and_safety_net_override(self) -> None:
        fake_gemini_rx = {
            "patient_name": None,
            "age_or_weight": "6th month ANC pregnant",
            "diagnosis_or_symptoms": "fever",
            "medications": [
                {
                    "name": "Tab Ibuprofen",
                    "dose": "400mg",
                    "frequency_code": "BD",
                    "frequency_english": "Twice daily",
                    "timing_english": "After food",
                    "duration": "3 days",
                    "regional_instruction": "Subah aur raat khane ke baad",
                }
            ],
            "advice": None,
            "next_followup_date": None,
            "safety_warnings": None,
            "risk_level": "ROUTINE",
            "clinic_summary": None,
            "patient_regional_summary": None,
        }
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}, clear=False):
            with patch.object(
                extractor,
                "_call_gemini_interaction",
                new=AsyncMock(return_value=(fake_gemini_rx, "gemini-3.5-flash-lite")),
            ):
                res = _run(
                    extractor.extract_rx(
                        "6th month ANC pregnant fever Tab Ibuprofen 400mg BD x 3 days",
                        "Hinglish",
                    )
                )
                self.assertEqual(res["parser_mode"], "gemini")
                self.assertEqual(res["risk_level"], "HIGH_RISK")
                self.assertTrue(
                    any("pregnancy" in w.lower() for w in res["safety_warnings"])
                )
                self.assertRegex(res["next_followup_date"], r"^\d{4}-\d{2}-\d{2}$")

    def test_rx_cross_instance_blob_fallback_and_newer_pin_precedence(self) -> None:
        from models import RxRecord

        remote_rec = RxRecord(
            token="blobTok99",
            pin="1111",
            rx_path="/rx/blobTok99",
            patient_name="Remote Clinic Patient",
            age_or_weight="34 yrs",
            diagnosis_or_symptoms="Fever",
            medications=[],
            advice="Hydrate well",
            next_followup_date="2026-12-25",
            safety_warnings=[],
            risk_level="ROUTINE",
            clinic_summary="Tab Paracetamol 650mg BD",
            patient_regional_summary="Subah aur raat ek goli",
            language="Hinglish",
            raw_transcript="Tab Paracetamol 650mg BD",
            created_at="2099-01-01T00:00:00+00:00",
        )
        # Seed older local Rx for PIN 1111
        main.send_rx_endpoint(
            RxSendRequest(
                patient_name="Old Local Patient",
                pin="1111",
                language="Hinglish",
            )
        )
        with patch.object(database, "_blob_get_rx", return_value=remote_rec):
            by_tok = main.get_rx_by_token_endpoint("blobTok99")
            self.assertEqual(by_tok.patient_name, "Remote Clinic Patient")
            by_pin = main.get_rx_by_pin_endpoint("1111")
            self.assertEqual(by_pin.token, "blobTok99")
            self.assertEqual(by_pin.patient_name, "Remote Clinic Patient")


if __name__ == "__main__":
    unittest.main()
