"""Dual-mode clinical extraction engine: Gemini 2.5 Flash + deterministic rule-engine fallback."""

import json
import re
from datetime import date
from typing import Any

import httpx

from clinical_rules import (
    build_missing_prompt,
    build_regional_reply,
    evaluate_clinical_risk,
    parse_transcript_rule_engine,
    patch_record_rule_engine,
)
from config import load_settings
from glossary import format_glossary_prompt_block
from models import ParserMode

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def is_gemini_configured() -> bool:
    return bool(load_settings().gemini_api_key)


def get_parser_mode() -> ParserMode:
    return "gemini" if is_gemini_configured() else "rule_engine"


async def _call_gemini_json(system_prompt: str, user_prompt: str) -> dict[str, Any] | None:
    """Call Gemini in strict JSON mode using header auth; return None on failure."""
    settings = load_settings()
    if not settings.gemini_api_key:
        return None

    endpoint = f"{settings.gemini_api_base}/{settings.gemini_model}:generateContent"
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds) as client:
            resp = await client.post(
                endpoint,
                headers={"x-goog-api-key": settings.gemini_api_key},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)
    except Exception:
        return None


def _sanitize_followup_date(raw_date: Any, fallback: str) -> str:
    candidate = str(raw_date or "").strip()
    return candidate if ISO_DATE_RE.match(candidate) else fallback


async def extract_visit(transcript: str, language: str = "Hinglish") -> dict[str, Any]:
    """Extract structured English RCH/ANMOL fields using Gemini or local rule engine."""
    if is_gemini_configured():
        today_str = date.today().isoformat()
        system_prompt = (
            "You are AshaScribe, a clinical public-health data extractor for Indian ASHA workers.\n"
            f"Today's date is {today_str}. Spoken language context: {language}.\n"
            "Indian Public-Health Glossary:\n"
            f"{format_glossary_prompt_block()}\n\n"
            "Rules:\n"
            "1. Resolve mid-sentence self-corrections ('nahi', 'actually', 'sorry', 'wait') by keeping ONLY the corrected value.\n"
            "2. Translate all clinical content into crisp, standardized English suitable for RCH/ANMOL registers.\n"
            "3. Return ONLY a JSON object with exact keys:\n"
            "   patient_name (string, empty if not mentioned),\n"
            "   visit_type ('ANC' | 'Newborn' | 'Immunization' | 'General'),\n"
            "   gestation_or_age (string),\n"
            "   vitals_and_symptoms (string),\n"
            "   interventions_given (string),\n"
            "   risk_level ('ROUTINE' | 'HIGH_RISK'),\n"
            "   risk_reason (string),\n"
            "   next_followup_date (YYYY-MM-DD),\n"
            "   missing_fields (array of 'patient_name' or 'visit_type' if truly absent),\n"
            "   regional_confirmation_reply (1-2 natural spoken sentences in the worker's selected language confirming what was logged, or asking for the missing field).\n"
        )
        ai_result = await _call_gemini_json(system_prompt, f"Transcript: {transcript}")
        if ai_result and isinstance(ai_result, dict):
            visit_type = ai_result.get("visit_type", "General")
            if visit_type not in ("ANC", "Newborn", "Immunization", "General"):
                visit_type = "General"

            vitals = str(ai_result.get("vitals_and_symptoms", "")).strip()[:500]
            interventions = str(ai_result.get("interventions_given", "")).strip()[:500]
            ai_risk = ai_result.get("risk_level", "ROUTINE")
            ai_reason = str(ai_result.get("risk_reason", "")).strip()[:500]

            safety_risk, safety_reason = evaluate_clinical_risk(
                vitals, transcript, visit_type, interventions
            )
            final_risk = (
                "HIGH_RISK"
                if (safety_risk == "HIGH_RISK" or ai_risk == "HIGH_RISK")
                else "ROUTINE"
            )
            final_reason = (
                safety_reason if safety_risk == "HIGH_RISK" else (ai_reason or safety_reason)
            )

            missing = [
                f for f in ai_result.get("missing_fields", []) if f in ("patient_name", "visit_type")
            ]
            patient_name = str(ai_result.get("patient_name", "")).strip()[:200]
            if not patient_name and "patient_name" not in missing:
                missing.append("patient_name")

            record = {
                "patient_name": patient_name,
                "visit_type": visit_type,
                "gestation_or_age": str(ai_result.get("gestation_or_age", "")).strip()[:100],
                "vitals_and_symptoms": vitals,
                "interventions_given": interventions,
                "risk_level": final_risk,
                "risk_reason": final_reason,
                "next_followup_date": _sanitize_followup_date(
                    ai_result.get("next_followup_date"), today_str
                ),
            }
            reply = str(ai_result.get("regional_confirmation_reply", "")).strip()
            if not reply:
                reply = build_regional_reply(record, language, missing)

            return {
                **record,
                "missing_fields": missing,
                "missing_field_prompt": build_missing_prompt(missing, language),
                "regional_confirmation_reply": reply,
                "parser_mode": "gemini",
                "raw_transcript": transcript,
                "language": language,
            }

    return parse_transcript_rule_engine(transcript, language)


async def patch_visit_field(
    current_record: dict[str, Any],
    correction_transcript: str,
    language: str = "Hinglish",
) -> dict[str, Any]:
    """Patch only the targeted field(s) in current_record from a spoken correction."""
    if is_gemini_configured():
        today_str = date.today().isoformat()
        system_prompt = (
            "You are AshaScribe. An ASHA worker is correcting ONE or MORE fields in an existing visit record.\n"
            f"Today's date is {today_str}. Language: {language}.\n"
            "Modify ONLY the fields mentioned in the correction transcript and keep all other fields unchanged.\n"
            "Return JSON with keys:\n"
            "  updated_record (object with the 8 clinical fields),\n"
            "  patched_fields (array of changed field names),\n"
            "  regional_confirmation_reply (short spoken confirmation in the worker's language)."
        )
        user_prompt = (
            f"Current record: {json.dumps(current_record)}\n"
            f"Correction transcript: {correction_transcript}"
        )
        ai_result = await _call_gemini_json(system_prompt, user_prompt)
        if ai_result and isinstance(ai_result.get("updated_record"), dict):
            updated = dict(ai_result["updated_record"])
            visit_type = updated.get("visit_type", "General")
            if visit_type not in ("ANC", "Newborn", "Immunization", "General"):
                visit_type = "General"
            updated["visit_type"] = visit_type

            safety_risk, safety_reason = evaluate_clinical_risk(
                str(updated.get("vitals_and_symptoms", "")),
                "",
                visit_type,
                str(updated.get("interventions_given", "")),
            )
            updated["risk_level"] = safety_risk
            updated["risk_reason"] = safety_reason
            updated["next_followup_date"] = _sanitize_followup_date(
                updated.get("next_followup_date"),
                str(current_record.get("next_followup_date") or today_str),
            )

            missing: list[str] = []
            if not str(updated.get("patient_name", "")).strip():
                missing.append("patient_name")

            reply = str(ai_result.get("regional_confirmation_reply", "")).strip() or build_regional_reply(
                updated, language, missing
            )
            return {
                "updated_record": updated,
                "patched_fields": list(ai_result.get("patched_fields", [])),
                "missing_fields": missing,
                "missing_field_prompt": build_missing_prompt(missing, language),
                "regional_confirmation_reply": reply,
                "parser_mode": "gemini",
            }

    return patch_record_rule_engine(current_record, correction_transcript, language)
