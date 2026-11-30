"""Dual-mode clinical extraction engine: Gemini Interactions API + deterministic rule-engine fallback."""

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
from config import SUPPORTED_GEMINI_MODELS, load_settings
from glossary import format_glossary_prompt_block
from models import ParserMode

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

EXTRACT_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "patient_name": {"type": "string"},
        "visit_type": {
            "type": "string",
            "enum": ["ANC", "Newborn", "Immunization", "General"],
        },
        "gestation_or_age": {"type": "string"},
        "vitals_and_symptoms": {"type": "string"},
        "interventions_given": {"type": "string"},
        "risk_level": {"type": "string", "enum": ["ROUTINE", "HIGH_RISK"]},
        "risk_reason": {"type": "string"},
        "next_followup_date": {"type": "string"},
        "missing_fields": {
            "type": "array",
            "items": {"type": "string", "enum": ["patient_name", "visit_type"]},
        },
        "regional_confirmation_reply": {"type": "string"},
    },
    "required": [
        "patient_name",
        "visit_type",
        "gestation_or_age",
        "vitals_and_symptoms",
        "interventions_given",
        "risk_level",
        "risk_reason",
        "next_followup_date",
        "missing_fields",
        "regional_confirmation_reply",
    ],
}

PATCH_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "updated_record": {
            "type": "object",
            "properties": {
                "patient_name": {"type": "string"},
                "visit_type": {
                    "type": "string",
                    "enum": ["ANC", "Newborn", "Immunization", "General"],
                },
                "gestation_or_age": {"type": "string"},
                "vitals_and_symptoms": {"type": "string"},
                "interventions_given": {"type": "string"},
                "risk_level": {"type": "string", "enum": ["ROUTINE", "HIGH_RISK"]},
                "risk_reason": {"type": "string"},
                "next_followup_date": {"type": "string"},
            },
            "required": [
                "patient_name",
                "visit_type",
                "gestation_or_age",
                "vitals_and_symptoms",
                "interventions_given",
                "risk_level",
                "risk_reason",
                "next_followup_date",
            ],
        },
        "patched_fields": {"type": "array", "items": {"type": "string"}},
        "regional_confirmation_reply": {"type": "string"},
    },
    "required": ["updated_record", "patched_fields", "regional_confirmation_reply"],
}


def is_gemini_configured() -> bool:
    return bool(load_settings().gemini_api_key)


def get_parser_mode() -> ParserMode:
    return "gemini" if is_gemini_configured() else "rule_engine"


def _candidate_models(preferred_model: str | None) -> list[str]:
    """Build ordered deduplicated list of Gemini Flash models to try."""
    settings = load_settings()
    ordered: list[str] = []
    if preferred_model and preferred_model.strip() in SUPPORTED_GEMINI_MODELS:
        ordered.append(preferred_model.strip())
    if settings.gemini_model and settings.gemini_model not in ordered:
        ordered.append(settings.gemini_model)
    for m in settings.gemini_fallback_models:
        if m not in ordered:
            ordered.append(m)
    return ordered


def _clean_str(value: Any, limit: int = 500) -> str:
    if value is None:
        return ""
    return str(value).strip()[:limit]


def _extract_json_from_interaction(data: dict[str, Any]) -> dict[str, Any] | None:
    """Parse JSON text from the final model_output step of an Interactions API response."""
    steps = data.get("steps") or []
    for step in reversed(steps):
        if step.get("type") == "model_output":
            for block in step.get("content") or []:
                if block.get("type") == "text" and block.get("text"):
                    raw_text = str(block["text"]).strip()
                    if raw_text.startswith("```"):
                        raw_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text).strip()
                    try:
                        parsed = json.loads(raw_text)
                        return parsed if isinstance(parsed, dict) else None
                    except json.JSONDecodeError:
                        # Attempt recovery if extra prose surrounds the JSON object
                        start = raw_text.find("{")
                        end = raw_text.rfind("}")
                        if start != -1 and end > start:
                            try:
                                parsed = json.loads(raw_text[start : end + 1])
                                return parsed if isinstance(parsed, dict) else None
                            except json.JSONDecodeError:
                                return None
                        return None
    return None


async def _call_gemini_interaction(
    system_prompt: str,
    user_prompt: str,
    response_schema: dict[str, Any],
    preferred_model: str | None = None,
) -> tuple[dict[str, Any] | None, str | None]:
    """
    Call Gemini Interactions API (POST /v1/interactions) with header auth and automatic
    failover across configured Gemini Flash models.
    """
    settings = load_settings()
    if not settings.gemini_api_key:
        return None, None

    headers = {
        "x-goog-api-key": settings.gemini_api_key,
        "Api-Revision": settings.gemini_api_revision,
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds) as client:
        for model_id in _candidate_models(preferred_model):
            payload = {
                "model": model_id,
                "system_instruction": system_prompt,
                "input": user_prompt,
                "response_format": response_schema,
                "store": False,
            }
            try:
                resp = await client.post(
                    settings.gemini_interactions_url,
                    headers=headers,
                    json=payload,
                )
                if resp.status_code != 200:
                    continue
                parsed = _extract_json_from_interaction(resp.json())
                if isinstance(parsed, dict):
                    return parsed, model_id
            except Exception:
                continue

    return None, None


def _sanitize_followup_date(raw_date: Any, fallback: str) -> str:
    candidate = str(raw_date or "").strip()
    return candidate if ISO_DATE_RE.match(candidate) else fallback


async def extract_visit(
    transcript: str,
    language: str = "Hinglish",
    model: str | None = None,
) -> dict[str, Any]:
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
            "3. Set patient_name to empty string if no beneficiary/mother name is mentioned.\n"
            "4. If 'Lakshmi avara magu' (Kannada) or '<Mother> ka baccha', format patient_name as 'Baby of <Mother>'.\n"
            "5. Populate regional_confirmation_reply with 1-2 natural spoken sentences in the worker's selected language confirming what was logged (or asking for a missing field).\n"
        )
        ai_result, model_used = await _call_gemini_interaction(
            system_prompt,
            f"Transcript: {transcript}",
            EXTRACT_JSON_SCHEMA,
            preferred_model=model,
        )
        if ai_result and isinstance(ai_result, dict):
            visit_type = ai_result.get("visit_type", "General")
            if visit_type not in ("ANC", "Newborn", "Immunization", "General"):
                visit_type = "General"

            vitals = _clean_str(ai_result.get("vitals_and_symptoms"), 500)
            interventions = _clean_str(ai_result.get("interventions_given"), 500)
            ai_risk = ai_result.get("risk_level", "ROUTINE")
            ai_reason = _clean_str(ai_result.get("risk_reason"), 500)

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

            raw_missing = ai_result.get("missing_fields")
            missing = (
                [f for f in raw_missing if f in ("patient_name", "visit_type")]
                if isinstance(raw_missing, list)
                else []
            )
            patient_name = _clean_str(ai_result.get("patient_name"), 200)
            if not patient_name and "patient_name" not in missing:
                missing.append("patient_name")

            record = {
                "patient_name": patient_name,
                "visit_type": visit_type,
                "gestation_or_age": _clean_str(ai_result.get("gestation_or_age"), 100),
                "vitals_and_symptoms": vitals,
                "interventions_given": interventions,
                "risk_level": final_risk,
                "risk_reason": final_reason,
                "next_followup_date": _sanitize_followup_date(
                    ai_result.get("next_followup_date"), today_str
                ),
            }
            reply = _clean_str(ai_result.get("regional_confirmation_reply"), 500)
            if not reply:
                reply = build_regional_reply(record, language, missing)

            return {
                **record,
                "missing_fields": missing,
                "missing_field_prompt": build_missing_prompt(missing, language),
                "regional_confirmation_reply": reply,
                "parser_mode": "gemini",
                "model_used": model_used,
                "raw_transcript": transcript,
                "language": language,
            }

    fallback = parse_transcript_rule_engine(transcript, language)
    fallback["model_used"] = None
    return fallback


async def patch_visit_field(
    current_record: dict[str, Any],
    correction_transcript: str,
    language: str = "Hinglish",
    model: str | None = None,
) -> dict[str, Any]:
    """Patch only the targeted field(s) in current_record from a spoken correction."""
    if is_gemini_configured():
        today_str = date.today().isoformat()
        system_prompt = (
            "You are AshaScribe. An ASHA worker is correcting ONE or MORE fields in an existing visit record.\n"
            f"Today's date is {today_str}. Language: {language}.\n"
            "Modify ONLY the fields mentioned in the correction transcript and keep all other fields unchanged.\n"
            "Write regional_confirmation_reply as a short spoken confirmation in the worker's language."
        )
        user_prompt = (
            f"Current record: {json.dumps(current_record)}\n"
            f"Correction transcript: {correction_transcript}"
        )
        ai_result, model_used = await _call_gemini_interaction(
            system_prompt,
            user_prompt,
            PATCH_JSON_SCHEMA,
            preferred_model=model,
        )
        if ai_result and isinstance(ai_result.get("updated_record"), dict):
            raw_updated = ai_result["updated_record"]
            visit_type = raw_updated.get("visit_type") or current_record.get("visit_type", "General")
            if visit_type not in ("ANC", "Newborn", "Immunization", "General"):
                visit_type = "General"

            updated = {
                "patient_name": _clean_str(raw_updated.get("patient_name"), 200),
                "visit_type": visit_type,
                "gestation_or_age": _clean_str(raw_updated.get("gestation_or_age"), 100),
                "vitals_and_symptoms": _clean_str(raw_updated.get("vitals_and_symptoms"), 500),
                "interventions_given": _clean_str(raw_updated.get("interventions_given"), 500),
                "next_followup_date": _sanitize_followup_date(
                    raw_updated.get("next_followup_date"),
                    _clean_str(current_record.get("next_followup_date"), 20) or today_str,
                ),
            }

            safety_risk, safety_reason = evaluate_clinical_risk(
                updated["vitals_and_symptoms"],
                "",
                visit_type,
                updated["interventions_given"],
            )
            updated["risk_level"] = safety_risk
            updated["risk_reason"] = safety_reason

            missing: list[str] = []
            if not updated["patient_name"]:
                missing.append("patient_name")

            raw_patched = ai_result.get("patched_fields")
            patched_fields = (
                [str(f) for f in raw_patched] if isinstance(raw_patched, list) else []
            )
            reply = _clean_str(ai_result.get("regional_confirmation_reply"), 500) or build_regional_reply(
                updated, language, missing
            )
            return {
                "updated_record": updated,
                "patched_fields": patched_fields,
                "missing_fields": missing,
                "missing_field_prompt": build_missing_prompt(missing, language),
                "regional_confirmation_reply": reply,
                "parser_mode": "gemini",
                "model_used": model_used,
            }

    fallback = patch_record_rule_engine(current_record, correction_transcript, language)
    fallback["model_used"] = None
    return fallback
