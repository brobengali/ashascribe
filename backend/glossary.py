"""Indian public-health glossary, regional vocabulary, and spoken templates."""

PUBLIC_HEALTH_GLOSSARY = {
    "ANC": "Antenatal Care",
    "PNC": "Postnatal Care",
    "HBNC": "Home-Based Newborn Care",
    "IFA": "Iron and Folic Acid (IFA) tablets",
    "TT": "Tetanus Toxoid (TT) injection",
    "Td": "Tetanus-Diphtheria (Td) vaccine",
    "BCG": "BCG vaccine",
    "OPV": "Oral Polio Vaccine (OPV)",
    "DPT": "DPT vaccine",
    "Pentavalent": "Pentavalent vaccine",
    "MMR": "Measles-Rubella / MMR vaccine",
    "PHC": "Primary Health Centre (PHC)",
    "CHC": "Community Health Centre (CHC)",
    "ANM": "Auxiliary Nurse Midwife (ANM)",
    "ASHA": "Accredited Social Health Activist (ASHA)",
    "BP": "Blood Pressure (BP)",
    "ORS": "Oral Rehydration Salts (ORS)",
    "RCH": "Reproductive & Child Health (RCH)",
    "ANMOL": "ANM Online (ANMOL)",
    "MCP": "Mother and Child Protection (MCP) card",
}

CORRECTION_PIVOTS = [
    "nahi",
    "nahin",
    "actually",
    "sorry",
    "wait",
    "matlab",
    "alla",
    "illa",
    "chukla",
    "correction",
]

SYMPTOM_NORMALIZATION = [
    ("fever", "Fever"),
    ("bukhar", "Fever"),
    ("jvara", "Fever"),
    ("taap", "Fever"),
    ("feeding kammi", "Poor feeding"),
    ("poor feeding", "Poor feeding"),
    ("doodh nahi", "Poor feeding"),
    ("not feeding", "Poor feeding"),
    ("kamzor", "Weakness / lethargy"),
    ("sujan", "Edema / swelling"),
    ("swelling", "Edema / swelling"),
    ("edema", "Edema / swelling"),
    ("bleeding", "Bleeding"),
    ("raktsrav", "Bleeding"),
    ("khoon", "Bleeding"),
    ("chakkar", "Dizziness / blurred vision"),
    ("convulsion", "Convulsions / fits"),
    ("fits", "Convulsions / fits"),
    ("jhatke", "Convulsions / fits"),
    ("anemia", "Anemia"),
    ("khoon ki kami", "Anemia"),
    ("bp thoda high", "Elevated BP"),
    ("bp high", "Elevated BP"),
    ("high bp", "Elevated BP"),
    ("bp normal", "BP normal"),
    ("weight normal", "Weight normal"),
    ("normal aahe", "Normal findings"),
]

INTERVENTION_NORMALIZATION = [
    ("pentavalent", "Pentavalent vaccine administered"),
    ("bcg", "BCG vaccine administered"),
    ("opv", "OPV drops administered"),
    ("polio", "Polio vaccine administered"),
    ("rotavirus", "Rotavirus vaccine administered"),
    ("measles", "MR/Measles vaccine administered"),
    ("tt", "TT/Td injection given"),
    ("iron tablets", "Iron & Folic Acid (IFA) tablets given"),
    ("iron tablet", "Iron & Folic Acid (IFA) tablets given"),
    ("ifa", "Iron & Folic Acid (IFA) tablets given"),
    ("iron", "Iron & Folic Acid (IFA) supplementation"),
    ("calcium", "Calcium tablets given"),
    ("ors", "ORS packets given"),
    ("paracetamol", "Paracetamol advised"),
    ("phc bhejna", "Referred to PHC"),
    ("phc doctor ge refer", "Urgent referral to PHC Doctor"),
    ("phc refer", "Referred to PHC"),
    ("refer madbeku", "Urgent referral to PHC Doctor"),
    ("phc", "PHC follow-up / referral advised"),
]

MISSING_PROMPTS = {
    "Hinglish": {
        "patient_name": "Patient ka naam kya hai?",
        "visit_type": "Yeh ANC, Newborn, ya Immunization visit hai?",
    },
    "Kanglish": {
        "patient_name": "Patient hesaru enu?",
        "visit_type": "Idu ANC, Newborn, athava Immunization visit aa?",
    },
    "Marathi-English": {
        "patient_name": "Patient cha naav kay aahe?",
        "visit_type": "Hi ANC, Newborn, ki Immunization visit aahe?",
    },
}


def format_glossary_prompt_block() -> str:
    """Render compact Indian public-health glossary for Gemini system prompt."""
    lines = [f"- {k}: {v}" for k, v in PUBLIC_HEALTH_GLOSSARY.items()]
    return "\n".join(lines)


RX_SHORTHAND_MAP = {
    "OD": "Once daily",
    "BD": "Twice daily",
    "BID": "Twice daily",
    "TDS": "Three times daily",
    "TID": "Three times daily",
    "QID": "Four times daily",
    "HS": "At bedtime",
    "SOS": "As needed",
    "STAT": "Immediately",
    "AC": "Before food",
    "PC": "After food",
    "TAB": "Tablet",
    "CAP": "Capsule",
    "SYR": "Syrup",
    "INJ": "Injection",
}

RX_REGIONAL_SCHEDULE = {
    "Hinglish": {
        "OD": "din mein ek baar",
        "BD": "subah aur raat",
        "TDS": "subah, dopahar aur raat",
        "QID": "din mein chaar baar",
        "HS": "raat ko sone se pehle",
        "SOS": "zaroorat padne par",
        "STAT": "turant abhi",
        "PC": "khane ke baad",
        "AC": "khane se pehle",
        "unit_tablet": "ek goli",
        "unit_syrup": "ek chammach / mapi hui dose",
        "days": "din tak",
    },
    "Kanglish": {
        "OD": "dinakke ondu baari",
        "BD": "beligge mattu raatri",
        "TDS": "beligge, madhyahna mattu raatri",
        "QID": "dinakke naalku baari",
        "HS": "raatri malaguva munche",
        "SOS": "avashyakate iddaga",
        "STAT": "tuttಾಗಿ eegale",
        "PC": "ootada nantara",
        "AC": "ootakke munche",
        "unit_tablet": "ondu maatre",
        "unit_syrup": "ondu spoon / alate dose",
        "days": "dinagala kaala",
    },
    "Marathi-English": {
        "OD": "divsatun ekda",
        "BD": "sakali aani ratri",
        "TDS": "sakali, dupari aani ratri",
        "QID": "divsatun char vela",
        "HS": "ratri jhopnyapurvi",
        "SOS": "garaj aslyas",
        "STAT": "taatkal aata",
        "PC": "jevnanantar",
        "AC": "jevnaaadhi",
        "unit_tablet": "ek goli",
        "unit_syrup": "ek chamcha / mojlela dose",
        "days": "divas",
    },
}

PREGNANCY_CONTRAINDICATED_DRUGS = (
    "ibuprofen",
    "diclofenac",
    "naproxen",
    "aspirin",
    "aceclofenac",
    "nimesulide",
    "doxycycline",
    "tetracycline",
    "ciprofloxacin",
    "levofloxacin",
    "atorvastatin",
    "rosuvastatin",
    "isotretinoin",
    "methotrexate",
    "warfarin",
    "misoprostol",
)

