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


if __name__ == "__main__":
    unittest.main()
