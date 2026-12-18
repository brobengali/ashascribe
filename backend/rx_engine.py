"""Doctor & Nurse Voice-to-Clean-Rx deterministic parser and prescription safety checks."""

import re
from datetime import date, timedelta
from typing import Any

from clinical_rules import (
    evaluate_clinical_risk,
    extract_followup_date,
    extract_patient_name,
    extract_weight_kg,
    resolve_self_corrections,
)
from glossary import (
    CORRECTION_PIVOTS,
    PREGNANCY_CONTRAINDICATED_DRUGS,
    RX_REGIONAL_SCHEDULE,
    RX_SHORTHAND_MAP,
)

FORM_PREFIX_RE = re.compile(
    r"\b(Tab(?:let)?s?|Cap(?:sule)?s?|Syr(?:up)?|Inj(?:ection)?|Drop(?:s)?|ORS)\b\.?",
    flags=re.IGNORECASE,
)

COMMON_DRUGS = (
    "paracetamol",
    "dolo",
    "crocin",
    "ibuprofen",
    "diclofenac",
    "amoxicillin",
    "azithromycin",
    "cetirizine",
    "levocetirizine",
    "pantoprazole",
    "omeprazole",
    "metformin",
    "amlodipine",
    "ondansetron",
    "domperidone",
    "ors",
    "zinc",
    "ifa",
    "iron",
    "folic acid",
    "calcium",
    "doxycycline",
    "ciprofloxacin",
)


def resolve_rx_self_corrections(text: str) -> str:
    """Resolve spoken Rx self-corrections like '500mg, nahi 650mg' or 'TDS nahi BD'."""
    if not text:
        return ""
    pivot_group = "|".join(re.escape(p) for p in CORRECTION_PIVOTS)

    # Dosage self-correction: '500mg, nahi 650mg' or '500 mg nahi 650 mg'
    dose_corr = re.compile(
        rf"\b\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|iu)\s*[,;]?\s*\b(?:{pivot_group})\b\s*[,:]?\s*(\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|iu))",
        flags=re.IGNORECASE,
    )
    resolved = dose_corr.sub(r"\1", text)

    # Shorthand frequency correction: 'TDS, nahi BD'
    freq_codes = "OD|BD|BID|TDS|TID|QID|HS|SOS|STAT|AC|PC"
    freq_corr = re.compile(
        rf"\b(?:{freq_codes})\b\s*[,;]?\s*\b(?:{pivot_group})\b\s*[,:]?\s*\b({freq_codes})\b",
        flags=re.IGNORECASE,
    )
    resolved = freq_corr.sub(r"\1", resolved)

    return resolve_self_corrections(resolved)


def _extract_age_or_weight(text: str) -> str:
    parts: list[str] = []
    age_match = re.search(
        r"\b(\d+(?:st|nd|rd|th)?\s*(?:years?|yrs?|y/o|months?|days?)\s*(?:old|male|female|child|baby|pregnant|anc)?)\b",
        text,
        flags=re.IGNORECASE,
    )
    if age_match:
        parts.append(re.sub(r"\s+", " ", age_match.group(1)).strip())
    elif re.search(r"\b(\d{1,3})\s*(male|female|m|f)\b", text, flags=re.IGNORECASE):
        m = re.search(r"\b(\d{1,3})\s*(male|female)\b", text, flags=re.IGNORECASE)
        if m:
            parts.append(f"{m.group(1)} yrs {m.group(2).capitalize()}")

    wt = extract_weight_kg(text)
    if wt is not None:
        parts.append(f"{wt:g} kg")
    return ", ".join(parts)


def _extract_diagnosis(text: str) -> str:
    low = text.lower()
    findings: list[str] = []

    bp_m = re.search(r"\b(\d{2,3})\s*(?:/|by|over)\s*(\d{2,3})\b", text, flags=re.IGNORECASE)
    if bp_m:
        findings.append(f"BP {bp_m.group(1)}/{bp_m.group(2)} mmHg")

    temp_m = re.search(r"\b(\d{2,3}(?:\.\d+)?)\s*(?:°?\s*[fF]|fever)\b", text, flags=re.IGNORECASE)
    if temp_m and 95 <= float(temp_m.group(1)) <= 108:
        findings.append(f"Fever {temp_m.group(1)}°F")
    elif any(k in low for k in ("viral fever", "fever", "bukhar", "jvara", "taap")):
        findings.append("Viral fever" if "viral fever" in low else "Fever")

    for kw, label in (
        ("body pain", "Body pain"),
        ("headache", "Headache"),
        ("cough", "Cough"),
        ("cold", "Cold / coryza"),
        ("vomiting", "Vomiting"),
        ("diarrhea", "Diarrhea / loose stools"),
        ("loose motion", "Diarrhea / loose stools"),
        ("pregnant", "Pregnancy / ANC"),
        ("anc", "Pregnancy / ANC"),
        ("edema", "Pedal edema"),
        ("sujan", "Edema / swelling"),
    ):
        if kw in low and label not in findings:
            findings.append(label)

    return ", ".join(findings) if findings else "Outpatient consultation"


def _build_med_regional_instruction(
    med_name: str,
    dose: str,
    freq_code: str,
    timing_code: str,
    duration: str,
    is_syrup: bool,
    language: str,
) -> str:
    vocab = RX_REGIONAL_SCHEDULE.get(language, RX_REGIONAL_SCHEDULE["Hinglish"])
    unit = vocab["unit_syrup"] if is_syrup else vocab["unit_tablet"]
    freq_text = vocab.get(freq_code, "")
    timing_text = vocab.get(timing_code, "")

    dur_text = ""
    if duration:
        num_m = re.search(r"(\d+)", duration)
        if num_m:
            dur_text = f"{num_m.group(1)} {vocab['days']}"
        else:
            dur_text = duration

    parts = [p for p in (freq_text, timing_text, unit, dur_text) if p]
    summary = ", ".join(parts) if parts else "Doctor ke bataye anusar lein"
    dose_part = f" ({dose})" if dose else ""
    return f"{med_name}{dose_part}: {summary}."


def _parse_single_med_segment(segment: str, language: str) -> dict[str, Any] | None:
    seg = segment.strip(" ,.;")
    if not seg:
        return None

    # Special case: ORS packet
    if re.search(r"\bors\b", seg, flags=re.IGNORECASE) and not re.search(
        r"\b(?:mg|ml)\b", seg, flags=re.IGNORECASE
    ):
        return {
            "name": "Oral Rehydration Salts (ORS)",
            "dose": "1 sachet in 1L water",
            "frequency_code": "SOS",
            "frequency_english": RX_SHORTHAND_MAP["SOS"],
            "timing_english": "Sip frequently",
            "duration": "As needed",
            "regional_instruction": _build_med_regional_instruction(
                "ORS", "1 sachet", "SOS", "", "As needed", True, language
            ),
        }

    form_match = FORM_PREFIX_RE.search(seg)
    form_label = ""
    rest = seg
    if form_match:
        raw_form = form_match.group(1).upper()[:3]
        form_label = RX_SHORTHAND_MAP.get(raw_form, form_match.group(1).capitalize())
        rest = seg[form_match.end() :].strip()

    # Extract dose (e.g., 650mg, 5 ml)
    dose = ""
    dose_m = re.search(r"\b(\d+(?:\.\d+)?)\s*(mg|ml|mcg|g|iu)\b", rest, flags=re.IGNORECASE)
    if dose_m:
        dose = f"{dose_m.group(1)} {dose_m.group(2).lower()}"

    # Extract drug name (tokens before dose or shorthand/duration)
    name_chunk = re.split(
        r"\b(?:\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|iu)|od|bd|bid|tds|tid|qid|hs|sos|stat|ac|pc|once|twice|thrice|for|\d+\s*(?:days?|weeks?))\b",
        rest,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0].strip(" ,.-")

    if not name_chunk:
        for drug in COMMON_DRUGS:
            if drug in seg.lower():
                name_chunk = drug.title()
                break

    if not name_chunk:
        return None

    full_name = f"{form_label} {name_chunk}".strip() if form_label else name_chunk
    is_syrup = form_label.lower() == "syrup" or "ml" in dose

    # Frequency code
    freq_code = ""
    freq_m = re.search(r"\b(OD|BD|BID|TDS|TID|QID|HS|SOS|STAT)\b", seg, flags=re.IGNORECASE)
    if freq_m:
        code = freq_m.group(1).upper()
        freq_code = "BD" if code == "BID" else ("TDS" if code == "TID" else code)
    elif re.search(r"\bonce\s+daily\b", seg, flags=re.IGNORECASE):
        freq_code = "OD"
    elif re.search(r"\btwice\s+daily\b", seg, flags=re.IGNORECASE):
        freq_code = "BD"
    elif re.search(r"\bthree\s+times\b", seg, flags=re.IGNORECASE):
        freq_code = "TDS"

    freq_english = RX_SHORTHAND_MAP.get(freq_code, "")

    # Timing code (PC / AC)
    timing_code = ""
    if re.search(r"\bPC\b|after\s+food|khane\s+ke\s+baad", seg, flags=re.IGNORECASE):
        timing_code = "PC"
    elif re.search(r"\bAC\b|before\s+food|khane\s+se\s+pehle", seg, flags=re.IGNORECASE):
        timing_code = "AC"
    elif freq_code == "HS":
        timing_code = "HS"

    timing_english = RX_SHORTHAND_MAP.get(timing_code, "")

    # Duration
    duration = ""
    dur_m = re.search(r"\b(\d+)\s*(days?|din|weeks?|hafte)\b", seg, flags=re.IGNORECASE)
    if dur_m:
        unit = "days" if dur_m.group(2).lower().startswith(("d",)) else "weeks"
        duration = f"{dur_m.group(1)} {unit}"

    return {
        "name": full_name,
        "dose": dose,
        "frequency_code": freq_code,
        "frequency_english": freq_english,
        "timing_english": timing_english,
        "duration": duration,
        "regional_instruction": _build_med_regional_instruction(
            full_name, dose, freq_code, timing_code, duration, is_syrup, language
        ),
    }


def parse_medications(text: str, language: str) -> list[dict[str, Any]]:
    """Split dictation into individual prescribed medications."""
    chunks = re.split(
        r"(?=(?:\b(?:Tab(?:let)?s?|Cap(?:sule)?s?|Syr(?:up)?|Inj(?:ection)?|Drop(?:s)?|ORS)\b))|[,;]\s*",
        text,
        flags=re.IGNORECASE,
    )
    meds: list[dict[str, Any]] = []
    seen_names: set[str] = set()

    for chunk in chunks:
        if not chunk or not chunk.strip():
            continue
        has_med_signal = bool(FORM_PREFIX_RE.search(chunk)) or any(
            d in chunk.lower() for d in COMMON_DRUGS
        )
        if not has_med_signal:
            continue
        parsed = _parse_single_med_segment(chunk, language)
        if parsed and parsed["name"].lower() not in seen_names:
            seen_names.add(parsed["name"].lower())
            meds.append(parsed)
    return meds


def evaluate_rx_safety_checks(
    medications: list[dict[str, Any]],
    raw_text: str,
    age_or_weight: str,
    diagnosis_or_symptoms: str,
) -> tuple[list[str], str]:
    """
    Deterministic clinical Rx safety checks:
    1. Missing dose or duration
    2. Pediatric weight-dose mismatch
    3. Pregnancy contraindications
    4. High-risk vitals / red-flag symptoms
    """
    warnings: list[str] = []
    high_risk = False
    combined = f"{raw_text} {age_or_weight} {diagnosis_or_symptoms}".lower()

    is_pregnant = any(
        k in combined for k in ("pregnant", "pregnancy", "anc", "garbhavati", "trimester")
    )

    wt = extract_weight_kg(f"{age_or_weight} {raw_text}")
    child_age_m = re.search(r"\b(\d+)\s*(?:years?|yrs?|y/o)\b", combined)
    is_pediatric = (
        (wt is not None and wt < 25.0)
        or (child_age_m is not None and int(child_age_m.group(1)) < 12)
        or any(k in combined for k in ("child", "baby", "infant", "pediatric", "newborn"))
    )

    for med in medications:
        m_name = str(med.get("name", "")).strip()
        m_low = m_name.lower()
        dose = str(med.get("dose", "")).strip()
        duration = str(med.get("duration", "")).strip()
        freq = str(med.get("frequency_code", "")).strip().upper()

        if "ors" in m_low:
            continue

        # 1. Pregnancy contraindications
        if is_pregnant and any(bad in m_low for bad in PREGNANCY_CONTRAINDICATED_DRUGS):
            warnings.append(
                f"PREGNANCY CONTRAINDICATION: {m_name} is unsafe in pregnancy — substitute with pregnancy-safe option."
            )
            high_risk = True

        # 2. Pediatric dose check
        if is_pediatric:
            mg_m = re.search(r"(\d+(?:\.\d+)?)\s*mg\b", dose.lower())
            if mg_m and float(mg_m.group(1)) >= 500:
                warnings.append(
                    f"PEDIATRIC DOSE MISMATCH: {m_name} {dose} exceeds pediatric tablet strength for {age_or_weight or 'child'} — verify weight-based mg/kg syrup dose."
                )
                high_risk = True

        # 3. Missing dose or duration
        if not dose:
            warnings.append(f"MISSING DOSE: Specify dosage strength (mg/ml) for {m_name}.")
            high_risk = True
        if not duration and freq not in ("SOS", "STAT"):
            warnings.append(f"MISSING DURATION: Specify number of days for {m_name}.")

    # 4. Vitals & danger sign safety-net
    vitals_risk, vitals_reason = evaluate_clinical_risk(
        diagnosis_or_symptoms, raw_text, "ANC" if is_pregnant else "General", ""
    )
    if vitals_risk == "HIGH_RISK":
        warnings.append(f"HIGH-RISK CLINICAL FLAG: {vitals_reason}")
        high_risk = True

    if not medications:
        warnings.append("NO MEDICATIONS DETECTED: Verify spoken medicine name and dosage.")

    return warnings, ("HIGH_RISK" if high_risk else "ROUTINE")


def build_patient_regional_summary(
    patient_name: str,
    medications: list[dict[str, Any]],
    advice: str,
    next_followup_date: str,
    language: str,
) -> str:
    """Create a spoken-ready patient summary in the selected regional language."""
    name = patient_name or "Patient"
    med_lines = [m["regional_instruction"] for m in medications if m.get("regional_instruction")]
    meds_joined = " ".join(med_lines)

    if language == "Kanglish":
        intro = f"{name} avara prescription:"
        adv = f" Salahe: {advice}." if advice else ""
        fu = f" Mundina follow-up {next_followup_date} ge." if next_followup_date else ""
        return f"{intro} {meds_joined}{adv}{fu}".strip()

    if language == "Marathi-English":
        intro = f"{name} yanchi aushadhe:"
        adv = f" Salla: {advice}." if advice else ""
        fu = f" Pudhcya follow-up {next_followup_date} la." if next_followup_date else ""
        return f"{intro} {meds_joined}{adv}{fu}".strip()

    intro = f"{name} ki dawai:"
    adv = f" Salah: {advice}." if advice else ""
    fu = f" Agla follow-up {next_followup_date} ko." if next_followup_date else ""
    return f"{intro} {meds_joined}{adv}{fu}".strip()


def build_clinic_summary(
    patient_name: str,
    age_or_weight: str,
    diagnosis: str,
    medications: list[dict[str, Any]],
    advice: str,
) -> str:
    lines = [
        f"Rx — {patient_name or 'Patient'}"
        + (f" ({age_or_weight})" if age_or_weight else ""),
        f"Clinical Notes: {diagnosis}",
    ]
    for idx, m in enumerate(medications, start=1):
        bits = [
            m.get("name", ""),
            m.get("dose", ""),
            m.get("frequency_english") or m.get("frequency_code", ""),
            m.get("timing_english", ""),
            f"x {m['duration']}" if m.get("duration") else "",
        ]
        lines.append(f"{idx}. " + " · ".join(b for b in bits if b))
    if advice:
        lines.append(f"Advice: {advice}")
    return "\n".join(lines)


def _extract_advice(text: str) -> str:
    low = text.lower()
    advice_items: list[str] = []
    if "plenty of fluids" in low or "pani" in low or "fluids" in low:
        advice_items.append("Drink plenty of fluids")
    if "rest" in low or "aaram" in low:
        advice_items.append("Adequate rest")
    if "ors" in low:
        advice_items.append("Continue ORS hydration")
    if "phc" in low or "refer" in low:
        advice_items.append("Review at PHC if symptoms worsen")
    return "; ".join(advice_items) or "Take medications as prescribed and hydrate well"


def parse_rx_rule_engine(transcript: str, language: str = "Hinglish") -> dict[str, Any]:
    """Deterministically parse doctor/nurse voice dictation into Dual-View Rx + safety warnings."""
    cleaned = resolve_rx_self_corrections(transcript)
    patient_name = extract_patient_name(cleaned)
    age_or_weight = _extract_age_or_weight(cleaned)
    diagnosis = _extract_diagnosis(cleaned)
    medications = parse_medications(cleaned, language)
    advice = _extract_advice(cleaned)

    safety_warnings, risk_level = evaluate_rx_safety_checks(
        medications, cleaned, age_or_weight, diagnosis
    )

    today = date.today()
    if any(k in cleaned.lower() for k in ("3 days", "3 din")) and not medications:
        next_followup = (today + timedelta(days=3)).isoformat()
    else:
        next_followup = extract_followup_date(cleaned, risk_level, today)

    clinic_summary = build_clinic_summary(
        patient_name, age_or_weight, diagnosis, medications, advice
    )
    patient_summary = build_patient_regional_summary(
        patient_name, medications, advice, next_followup, language
    )

    return {
        "patient_name": patient_name,
        "age_or_weight": age_or_weight,
        "diagnosis_or_symptoms": diagnosis,
        "medications": medications,
        "advice": advice,
        "next_followup_date": next_followup,
        "safety_warnings": safety_warnings,
        "risk_level": risk_level,
        "clinic_summary": clinic_summary,
        "patient_regional_summary": patient_summary,
        "parser_mode": "rule_engine",
        "model_used": None,
        "raw_transcript": transcript,
        "language": language,
    }
