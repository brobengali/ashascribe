"""Deterministic clinical rule-engine parser and safety-net risk evaluator."""

import re
from datetime import date, timedelta
from typing import Any

from glossary import (
    CORRECTION_PIVOTS,
    INTERVENTION_NORMALIZATION,
    MISSING_PROMPTS,
    SYMPTOM_NORMALIZATION,
)


def resolve_self_corrections(text: str) -> str:
    """
    Resolve mid-sentence spoken self-corrections such as:
    - '6th month, nahi 7th month' -> '7th month'
    - 'BP 120 by 80 nahi 140 by 90' -> 'BP 140 by 90'
    - 'Sangeeta nahi Sunita Devi' -> 'Sunita Devi'
    """
    if not text:
        return ""

    # Pattern 1: ordinal/number + unit followed by pivot and replacement (e.g., '6th month, nahi 7th month')
    pivot_group = "|".join(re.escape(p) for p in CORRECTION_PIVOTS)
    unit_pattern = re.compile(
        rf"\b\d+(?:st|nd|rd|th)?\s*(?:month|months|week|weeks|day|days|kg|ml|mg)?\s*[,;]?\s*\b(?:{pivot_group})\b\s*[,:]?\s*(\d+(?:st|nd|rd|th)?\s*(?:month|months|week|weeks|day|days|kg|ml|mg)?)",
        flags=re.IGNORECASE,
    )
    resolved = unit_pattern.sub(r"\1", text)

    # Pattern 2: BP correction (e.g., '120 by 80 nahi 140 by 90' or '120/80 sorry 140/90')
    bp_corr = re.compile(
        rf"\b\d{{2,3}}\s*(?:/|by|over)\s*\d{{2,3}}\s*[,;]?\s*\b(?:{pivot_group})\b\s*[,:]?\s*(\d{{2,3}}\s*(?:/|by|over)\s*\d{{2,3}})",
        flags=re.IGNORECASE,
    )
    resolved = bp_corr.sub(r"\1", resolved)

    # Pattern 3: generic '<token(s)> nahi <replacement>' at phrase boundary
    generic_corr = re.compile(
        rf"([A-Za-z0-9\s]{{2,28}}?)\s*[,;]?\s*\b(?:{pivot_group})\b\s*[,:]?\s*([A-Za-z0-9][A-Za-z0-9\s]{{1,28}}?)(?=,|\.|$)",
        flags=re.IGNORECASE,
    )

    def _replace_generic(match: re.Match[str]) -> str:
        before = match.group(1).strip()
        after = match.group(2).strip()
        # Only replace if 'before' is short (1-3 words) and not a clause like 'feeding nahi'
        lower_before = before.lower()
        if any(neg in lower_before for neg in ("feeding", "doodh", "kharab", "nahi")):
            return match.group(0)
        if len(before.split()) <= 3:
            return after
        return match.group(0)

    # Avoid clobbering negative symptom phrases like 'feeding nahi kar raha'
    # Only apply generic replacement when pivot is followed by a clear noun/value and preceded by comma or start
    comma_pivot = re.compile(
        rf"(?:^|,\s*)([A-Za-z0-9\s]{{2,25}}?),\s*\b(?:{pivot_group})\b\s+([^,.]+)",
        flags=re.IGNORECASE,
    )
    resolved = comma_pivot.sub(lambda m: f", {m.group(2).strip()}" if text.startswith(m.group(0)) is False else m.group(2).strip(), resolved)

    # Simple name correction: 'Sangeeta nahi Sunita Devi'
    name_corr = re.compile(
        rf"\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*[,;]?\s*\b(?:{pivot_group})\b\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)",
    )
    resolved = name_corr.sub(r"\2", resolved)

    # Clean stray leading comma
    resolved = re.sub(r"^\s*,\s*", "", resolved)
    resolved = re.sub(r"\s{2,}", " ", resolved).strip()
    return resolved


def extract_bp(text: str) -> tuple[int, int] | None:
    """Extract systolic/diastolic BP values from '140/90', '140 by 90', or 'BP 140 90'."""
    match = re.search(r"\b(\d{2,3})\s*(?:/|by|over)\s*(\d{2,3})\b", text, flags=re.IGNORECASE)
    if not match:
        match = re.search(r"\bbp\s*(?:is|tha|hai|was|:)?\s*(\d{2,3})\s+(\d{2,3})\b", text, flags=re.IGNORECASE)
    if not match:
        return None
    systolic = int(match.group(1))
    diastolic = int(match.group(2))
    if 60 <= systolic <= 260 and 30 <= diastolic <= 160:
        return systolic, diastolic
    return None


def extract_weight_kg(text: str) -> float | None:
    """Extract numeric weight in kg if stated."""
    match = re.search(r"\b(\d+(?:\.\d+)?)\s*(?:kg|kilo|kgs)\b", text, flags=re.IGNORECASE)
    if match:
        val = float(match.group(1))
        if 0.5 <= val <= 150:
            return val
    return None


def extract_gestation_or_age(text: str) -> str:
    """Extract pregnancy gestation (e.g., '7th month') or child age (e.g., '12 days old')."""
    patterns = [
        r"\b(\d+(?:st|nd|rd|th)?\s*months?\s*(?:baby|infant|newborn|old)?)\b",
        r"\b(\d+\s*(?:days?|weeks?)\s*(?:old)?)\b",
        r"\b(\d+\s*(?:mahine|mahina|hafte|din))\b",
    ]
    for pat in patterns:
        match = re.search(pat, text, flags=re.IGNORECASE)
        if match:
            val = re.sub(r"\s+", " ", match.group(1)).strip()
            # Normalize regional time units to English
            val = re.sub(r"\bmahine|mahina\b", "months", val, flags=re.IGNORECASE)
            val = re.sub(r"\bhafte\b", "weeks", val, flags=re.IGNORECASE)
            val = re.sub(r"\bdin\b", "days", val, flags=re.IGNORECASE)
            return val
    return ""


def extract_patient_name(text: str) -> str:
    """Extract beneficiary name from common spoken patterns without false positives."""
    # Explicit 'Name <X> hai' / 'Patient name is <X>'
    explicit = re.search(
        r"\b(?:patient\s+name|name|naam|hesaru|naav)\s*(?:is|hai|aahe|ide|:)?\s*([A-Za-z][A-Za-z\s]{1,35}?)(?:\s+(?:hai|aahe|ide|h|is)\b|,|\.|$)",
        text,
        flags=re.IGNORECASE,
    )
    if explicit:
        candidate = explicit.group(1).strip(" ,.")
        if candidate and not _is_non_name_phrase(candidate):
            return _title_clean(candidate)

    # Kannada newborn relation: '<MotherName> avara magu ...' -> 'Baby of <MotherName>'
    kn_baby = re.search(r"^([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+avara\s+magu\b", text.strip(), flags=re.IGNORECASE)
    if kn_baby:
        mother = _title_clean(kn_baby.group(1))
        return f"Baby of {mother}"

    # Hindi/Marathi newborn relation: '<MotherName> ka/ke/cha baccha/baal/magu'
    rel_baby = re.search(
        r"^([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+(?:ka|ki|ke|cha|chi)\s+(?:baccha|bacche|baby|newborn|baal)\b",
        text.strip(),
        flags=re.IGNORECASE,
    )
    if rel_baby:
        mother = _title_clean(rel_baby.group(1))
        return f"Baby of {mother}"

    # Leading comma-separated name: 'Sunita Devi, 7th month...'
    first_chunk = text.split(",")[0].strip()
    words = first_chunk.split()
    if 1 <= len(words) <= 4 and not _is_non_name_phrase(first_chunk):
        # Strip trailing clinical words if user didn't put a comma
        cleaned = re.split(
            r"\b(?:\d|anc|pnc|hbnc|bp|fever|vaccine|month|months|week|weeks|day|days|visit|checkup)\b",
            first_chunk,
            maxsplit=1,
            flags=re.IGNORECASE,
        )[0].strip(" ,.-")
        if cleaned and 1 <= len(cleaned.split()) <= 3 and not _is_non_name_phrase(cleaned):
            return _title_clean(cleaned)

    return ""


def _is_non_name_phrase(phrase: str) -> bool:
    low = phrase.lower().strip()
    if not low or re.match(r"^\d", low):
        return True
    non_names = (
        "anc",
        "pnc",
        "hbnc",
        "immunization",
        "vaccine",
        "bp",
        "fever",
        "baby",
        "newborn",
        "visit",
        "month",
        "days",
        "weeks",
        "weight",
        "iron",
        "phc",
        "follow",
    )
    tokens = set(re.findall(r"[a-z]+", low))
    return bool(tokens.intersection(non_names))


def _title_clean(name: str) -> str:
    return " ".join(part.capitalize() for part in name.split())


def classify_visit_type(text: str) -> tuple[str, bool]:
    """Return (visit_type, explicitly_detected)."""
    low = text.lower()

    immunization_kw = (
        "vaccine",
        "vaccination",
        "immunization",
        "tikakaran",
        "pentavalent",
        "bcg",
        "opv",
        "polio",
        "rotavirus",
        "measles",
        "mmr",
        "dpt",
    )
    if any(k in low for k in immunization_kw):
        return "Immunization", True

    anc_kw = (
        "anc",
        "antenatal",
        "pregnant",
        "pregnancy",
        "garbhavati",
        "trimester",
        "gestation",
        "ifa",
        "iron tablet",
        "tt ",
        "td ",
        "pedal edema",
    )
    if any(k in low for k in anc_kw) or re.search(r"\b\d+(?:st|nd|rd|th)\s+month\b", low):
        return "ANC", True

    newborn_kw = (
        "newborn",
        "hbnc",
        "magu",
        "days old",
        "day old",
        "birth weight",
        "cord",
        "neonate",
        "shishu",
        "baal",
    )
    if any(k in low for k in newborn_kw) or ("baby" in low and ("feeding" in low or "days" in low)):
        return "Newborn", True

    if "general" in low or "checkup" in low:
        return "General", True

    return "General", False


def extract_vitals_and_symptoms(text: str) -> str:
    """Normalize vitals and symptoms into clear English clinical text."""
    parts: list[str] = []
    bp = extract_bp(text)
    if bp:
        parts.append(f"BP {bp[0]}/{bp[1]} mmHg")

    wt = extract_weight_kg(text)
    if wt is not None:
        parts.append(f"Weight {wt:g} kg")

    low = text.lower()
    seen: set[str] = set()
    for token, english_label in SYMPTOM_NORMALIZATION:
        if token in low and english_label not in seen:
            # Skip redundant generic 'Elevated BP' if exact numeric BP already extracted
            if english_label == "Elevated BP" and bp:
                continue
            # Skip generic 'Normal findings' when specific normal vital already captured
            if english_label == "Normal findings" and (
                "Weight normal" in seen or "BP normal" in seen
            ):
                continue
            seen.add(english_label)
            parts.append(english_label)

    if not parts:
        return "No abnormal vitals or acute symptoms reported"
    return ", ".join(parts)


def extract_interventions(text: str) -> str:
    """Extract normalized public-health interventions and referrals."""
    low = text.lower()
    items: list[str] = []
    for token, label in INTERVENTION_NORMALIZATION:
        if token in low and label not in items:
            # Avoid duplicate generic PHC message if urgent referral already added
            if label == "PHC follow-up / referral advised" and any("PHC" in x for x in items):
                continue
            if label == "Referred to PHC" and any("Urgent referral to PHC" in x for x in items):
                continue
            if label == "Iron & Folic Acid (IFA) supplementation" and any("IFA" in x for x in items):
                continue
            items.append(label)

    if not items:
        return "Routine counseling and home visit assessment"
    return "; ".join(items)


def extract_followup_date(text: str, risk_level: str, reference_date: date | None = None) -> str:
    """Resolve relative follow-up phrases into an ISO YYYY-MM-DD date."""
    today = reference_date or date.today()
    low = text.lower()

    if any(k in low for k in ("urgent", "today", "aaj", "immediately", "ivattu", "aajach")):
        # If urgent PHC referral + next week wasn't asked, schedule immediate follow-up today/tomorrow
        if "agle hafte" in low or "next week" in low:
            return (today + timedelta(days=7)).isoformat()
        return today.isoformat()

    if any(k in low for k in ("agle hafte", "next week", "mundina vaara", "pudhcya aathavdyat", "1 week", "7 days")):
        return (today + timedelta(days=7)).isoformat()

    if any(k in low for k in ("next month", "agle mahine", "mundina tingalu", "pudhcya mahinyat", "1 month")):
        return (today + timedelta(days=30)).isoformat()

    if any(k in low for k in ("kal", "tomorrow", "nale", "udya")):
        return (today + timedelta(days=1)).isoformat()

    days_match = re.search(r"\b(\d+)\s*(?:days?|din)\s*(?:baad|after|later|nodu|nantar)?\b", low)
    if days_match and "days old" not in low and "day old" not in low:
        delta = min(int(days_match.group(1)), 90)
        return (today + timedelta(days=delta)).isoformat()

    weeks_match = re.search(r"\b(\d+)\s*(?:weeks?|hafte)\s*(?:baad|after|later)?\b", low)
    if weeks_match:
        delta = min(int(weeks_match.group(1)) * 7, 180)
        return (today + timedelta(days=delta)).isoformat()

    default_days = 7 if risk_level == "HIGH_RISK" else 30
    return (today + timedelta(days=default_days)).isoformat()


def evaluate_clinical_risk(
    vitals_text: str,
    raw_text: str,
    visit_type: str,
    interventions_text: str = "",
) -> tuple[str, str]:
    """
    Deterministic clinical safety-net rules.
    Runs in BOTH Gemini and rule-engine modes so high-risk flags are never missed.
    """
    combined = f"{vitals_text} {raw_text} {interventions_text}".lower()
    reasons: list[str] = []

    bp = extract_bp(f"{vitals_text} {raw_text}")
    if bp:
        sys_val, dia_val = bp
        if sys_val >= 140 or dia_val >= 90:
            reasons.append(f"Hypertension / elevated BP ({sys_val}/{dia_val} mmHg >= 140/90)")
    elif any(k in combined for k in ("high bp", "bp high", "bp thoda high", "elevated bp")):
        reasons.append("Elevated blood pressure reported")

    if any(k in combined for k in ("severe anemia", "khoon ki kami")):
        reasons.append("Possible severe anemia")

    if any(k in combined for k in ("bleeding", "raktsrav", "khoon", "hemorrhage")):
        reasons.append("Bleeding reported")

    if any(k in combined for k in ("convulsion", "fits", "jhatke", "blurred vision")):
        reasons.append("Neurological danger sign (convulsions / blurred vision)")

    if any(k in combined for k in ("edema", "sujan", "swelling")) and visit_type == "ANC":
        reasons.append("Edema in pregnancy (pre-eclampsia screen)")

    # Newborn danger signs (HBNC)
    is_newborn_context = visit_type == "Newborn" or any(
        k in combined for k in ("newborn", "magu", "days old", "day old", "hbnc")
    )
    if is_newborn_context:
        if any(k in combined for k in ("fever", "bukhar", "jvara", "taap")):
            reasons.append("Newborn fever danger sign")
        if any(k in combined for k in ("poor feeding", "feeding kammi", "not feeding", "doodh nahi")):
            reasons.append("Newborn poor feeding danger sign")
        if any(k in combined for k in ("breathing", "chest indrawing", "lethargy", "unresponsive")):
            reasons.append("Newborn respiratory/lethargy danger sign")
        wt = extract_weight_kg(combined)
        if wt is not None and wt < 2.5:
            reasons.append(f"Low birth weight ({wt:g} kg < 2.5 kg)")

    if any(k in combined for k in ("urgent", "refer madbeku", "phc doctor ge refer")):
        if not reasons:
            reasons.append("Urgent PHC Medical Officer referral indicated")

    if reasons:
        return "HIGH_RISK", "; ".join(reasons)

    if visit_type == "Immunization":
        return "ROUTINE", "Routine immunization visit — no danger signs"
    return "ROUTINE", "No clinical danger signs detected"


def build_regional_reply(record: dict[str, Any], language: str, missing_fields: list[str]) -> str:
    """Generate a natural, ASHA-friendly spoken confirmation sentence."""
    if missing_fields:
        first_missing = missing_fields[0]
        prompts = MISSING_PROMPTS.get(language, MISSING_PROMPTS["Hinglish"])
        return prompts.get(first_missing, "Kripya zaroori jankari batayein.")

    name = record.get("patient_name") or "Patient"
    visit_type = record.get("visit_type") or "General"
    age = record.get("gestation_or_age") or ""
    risk_level = record.get("risk_level") or "ROUTINE"
    followup = record.get("next_followup_date") or ""
    age_part = f" ({age})" if age else ""

    if language == "Kanglish":
        if risk_level == "HIGH_RISK":
            return (
                f"{name}{age_part} avara {visit_type} visit record aagide. "
                f"Idu HIGH RISK case ide, dayavittu PHC doctor ge urgent refer maadi. "
                f"Next follow-up {followup} ge ide."
            )
        return (
            f"{name}{age_part} avara {visit_type} visit routine aagi record aagide. "
            f"Next follow-up {followup} ge ide."
        )

    if language == "Marathi-English":
        if risk_level == "HIGH_RISK":
            return (
                f"{name}{age_part} yanchi {visit_type} visit record jhali aahe. "
                f"Ha HIGH RISK case aahe, krupaya PHC doctor kade pathva. "
                f"Pudhcya follow-up chi tarikh {followup} aahe."
            )
        return (
            f"{name}{age_part} yanchi {visit_type} visit routine mhanun record jhali aahe. "
            f"Pudhcya follow-up {followup} la aahe."
        )

    # Default Hinglish
    if risk_level == "HIGH_RISK":
        return (
            f"{name}{age_part} ki {visit_type} visit record ho gayi hai. "
            f"Yeh HIGH RISK case hai, kripya PHC doctor ko refer karein. "
            f"Agla follow-up {followup} ko hai."
        )
    return (
        f"{name}{age_part} ki {visit_type} visit routine ke roop mein record ho gayi hai. "
        f"Agla follow-up {followup} ko hai."
    )


def build_missing_prompt(missing_fields: list[str], language: str) -> str | None:
    if not missing_fields:
        return None
    prompts = MISSING_PROMPTS.get(language, MISSING_PROMPTS["Hinglish"])
    return prompts.get(missing_fields[0])


def parse_transcript_rule_engine(transcript: str, language: str = "Hinglish") -> dict[str, Any]:
    """Parse raw voice transcript deterministically into structured RCH/ANMOL fields."""
    cleaned = resolve_self_corrections(transcript)
    patient_name = extract_patient_name(cleaned)
    visit_type, visit_detected = classify_visit_type(cleaned)
    gestation_or_age = extract_gestation_or_age(cleaned)
    vitals = extract_vitals_and_symptoms(cleaned)
    interventions = extract_interventions(cleaned)
    risk_level, risk_reason = evaluate_clinical_risk(vitals, cleaned, visit_type, interventions)
    next_followup_date = extract_followup_date(cleaned, risk_level)

    missing_fields: list[str] = []
    if not patient_name:
        missing_fields.append("patient_name")
    if not visit_detected:
        missing_fields.append("visit_type")

    record = {
        "patient_name": patient_name,
        "visit_type": visit_type,
        "gestation_or_age": gestation_or_age,
        "vitals_and_symptoms": vitals,
        "interventions_given": interventions,
        "risk_level": risk_level,
        "risk_reason": risk_reason,
        "next_followup_date": next_followup_date,
    }

    return {
        **record,
        "missing_fields": missing_fields,
        "missing_field_prompt": build_missing_prompt(missing_fields, language),
        "regional_confirmation_reply": build_regional_reply(record, language, missing_fields),
        "parser_mode": "rule_engine",
        "raw_transcript": transcript,
        "language": language,
    }


def patch_record_rule_engine(
    current_record: dict[str, Any],
    correction_transcript: str,
    language: str = "Hinglish",
) -> dict[str, Any]:
    """
    Patch ONLY the field(s) referenced in correction_transcript without wiping the rest.
    Examples:
    - 'Name Sangeeta Devi hai' -> updates patient_name
    - 'BP 130 by 80 hai' -> updates BP inside vitals_and_symptoms & re-evaluates risk
    - '7th month nahi 8th month' -> updates gestation_or_age
    """
    updated = dict(current_record)
    cleaned = resolve_self_corrections(correction_transcript)
    low = cleaned.lower()
    patched_fields: list[str] = []

    # 1. Name patch
    if any(k in low for k in ("name", "naam", "hesaru", "naav")):
        new_name = extract_patient_name(cleaned)
        if not new_name:
            # Fallback strip keyword
            stripped = re.sub(
                r"\b(?:patient\s+name|name|naam|hesaru|naav|is|hai|aahe|ide)\b",
                "",
                cleaned,
                flags=re.IGNORECASE,
            ).strip(" ,.")
            if stripped:
                new_name = _title_clean(stripped)
        if new_name:
            updated["patient_name"] = new_name
            patched_fields.append("patient_name")

    # 2. Visit type patch
    if any(k in low for k in ("visit", "anc", "newborn", "immunization", "vaccine", "general")):
        vt, detected = classify_visit_type(cleaned)
        if detected:
            updated["visit_type"] = vt
            patched_fields.append("visit_type")

    # 3. Gestation / age patch
    new_age = extract_gestation_or_age(cleaned)
    if new_age and any(k in low for k in ("month", "week", "day", "age", "umra", "mahine", "hafte", "din")):
        updated["gestation_or_age"] = new_age
        patched_fields.append("gestation_or_age")

    # 4. BP / Vitals / Symptoms patch
    new_bp = extract_bp(cleaned)
    new_wt = extract_weight_kg(cleaned)
    has_symptom_kw = any(tok in low for tok, _ in SYMPTOM_NORMALIZATION) or "bp" in low or "symptom" in low
    if new_bp or new_wt is not None or has_symptom_kw:
        existing_vitals = str(updated.get("vitals_and_symptoms", ""))
        if new_bp:
            bp_str = f"BP {new_bp[0]}/{new_bp[1]} mmHg"
            if re.search(r"BP\s+\d{2,3}/\d{2,3}\s*mmHg", existing_vitals, flags=re.IGNORECASE):
                existing_vitals = re.sub(
                    r"BP\s+\d{2,3}/\d{2,3}\s*mmHg",
                    bp_str,
                    existing_vitals,
                    flags=re.IGNORECASE,
                )
            elif existing_vitals and "No abnormal" not in existing_vitals:
                existing_vitals = f"{bp_str}, {existing_vitals}"
            else:
                existing_vitals = bp_str
            # Remove stale 'Elevated BP' label if BP is now normal
            if new_bp[0] < 140 and new_bp[1] < 90:
                existing_vitals = re.sub(r",?\s*Elevated BP", "", existing_vitals).strip(" ,")
        if new_wt is not None:
            wt_str = f"Weight {new_wt:g} kg"
            if re.search(r"Weight\s+\d+(?:\.\d+)?\s*kg", existing_vitals, flags=re.IGNORECASE):
                existing_vitals = re.sub(
                    r"Weight\s+\d+(?:\.\d+)?\s*kg",
                    wt_str,
                    existing_vitals,
                    flags=re.IGNORECASE,
                )
            else:
                existing_vitals = f"{existing_vitals}, {wt_str}".strip(" ,")
        if not new_bp and new_wt is None:
            existing_vitals = extract_vitals_and_symptoms(cleaned)
        updated["vitals_and_symptoms"] = existing_vitals
        patched_fields.append("vitals_and_symptoms")

    # 5. Interventions patch
    if any(tok in low for tok, _ in INTERVENTION_NORMALIZATION) or any(
        k in low for k in ("tablet", "dawai", "medicine", "vaccine", "refer", "intervention")
    ):
        updated["interventions_given"] = extract_interventions(cleaned)
        patched_fields.append("interventions_given")

    # 6. Follow-up date patch
    iso_date = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", cleaned)
    if iso_date:
        updated["next_followup_date"] = iso_date.group(1)
        patched_fields.append("next_followup_date")
    elif any(
        k in low
        for k in (
            "follow",
            "next week",
            "agle hafte",
            "next month",
            "kal",
            "tomorrow",
            "today",
            "baad",
            "date",
        )
    ):
        updated["next_followup_date"] = extract_followup_date(
            cleaned, str(updated.get("risk_level", "ROUTINE"))
        )
        patched_fields.append("next_followup_date")

    # Re-evaluate deterministic clinical risk whenever vitals/visit_type/interventions changed
    if any(f in patched_fields for f in ("vitals_and_symptoms", "visit_type", "interventions_given")):
        # Evaluate strictly against updated vitals & visit_type (do not re-trigger on old raw transcript if BP was fixed)
        risk_level, risk_reason = evaluate_clinical_risk(
            str(updated.get("vitals_and_symptoms", "")),
            "",
            str(updated.get("visit_type", "General")),
            str(updated.get("interventions_given", "")),
        )
        updated["risk_level"] = risk_level
        updated["risk_reason"] = risk_reason
        if "risk_level" not in patched_fields:
            patched_fields.append("risk_level")

    # If nothing matched explicitly, apply smart fallback to patient_name if missing, else vitals
    if not patched_fields:
        if not updated.get("patient_name"):
            updated["patient_name"] = _title_clean(cleaned)
            patched_fields.append("patient_name")
        else:
            updated["vitals_and_symptoms"] = f"{updated.get('vitals_and_symptoms', '')}; {cleaned}".strip(" ;")
            patched_fields.append("vitals_and_symptoms")

    missing_fields: list[str] = []
    if not str(updated.get("patient_name", "")).strip():
        missing_fields.append("patient_name")
    if not str(updated.get("visit_type", "")).strip():
        missing_fields.append("visit_type")

    reply = build_regional_reply(updated, language, missing_fields)
    return {
        "updated_record": updated,
        "patched_fields": patched_fields,
        "missing_fields": missing_fields,
        "missing_field_prompt": build_missing_prompt(missing_fields, language),
        "regional_confirmation_reply": reply,
        "parser_mode": "rule_engine",
    }
