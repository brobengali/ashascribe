export type Language = "Hinglish" | "Kanglish" | "Marathi-English";
export type VisitType = "ANC" | "Newborn" | "Immunization" | "General";
export type RiskLevel = "ROUTINE" | "HIGH_RISK";
export type ParserMode = "gemini" | "rule_engine";
export type TabKey = "record" | "register" | "followups";
export type AppRole = "asha" | "rx";

export interface ExtractedVisit {
  patient_name: string;
  visit_type: VisitType;
  gestation_or_age: string;
  vitals_and_symptoms: string;
  interventions_given: string;
  risk_level: RiskLevel;
  risk_reason: string;
  next_followup_date: string;
  missing_fields: string[];
  missing_field_prompt: string | null;
  regional_confirmation_reply: string;
  parser_mode: ParserMode;
  model_used?: string | null;
  raw_transcript: string;
  language: Language;
}

export interface VisitRecord {
  id: number;
  visit_date: string;
  patient_name: string;
  visit_type: VisitType;
  gestation_or_age: string;
  vitals_and_symptoms: string;
  interventions_given: string;
  risk_level: RiskLevel;
  risk_reason: string;
  next_followup_date: string;
  followup_completed: boolean;
  raw_transcript: string;
  language: Language;
  created_at: string;
}

export interface HealthStatus {
  status: string;
  mode: ParserMode;
  gemini_configured: boolean;
  active_model?: string | null;
  available_models?: string[];
  total_visits: number;
}

export interface PatchFieldResponse {
  updated_record: Record<string, unknown>;
  patched_fields: string[];
  missing_fields: string[];
  missing_field_prompt: string | null;
  regional_confirmation_reply: string;
  parser_mode: ParserMode;
  model_used?: string | null;
}

export interface QueuedSyncItem {
  id: string;
  kind: "transcript" | "visit";
  transcript: string;
  language: Language;
  visitPayload?: Omit<VisitRecord, "id" | "visit_date" | "followup_completed" | "created_at">;
  queuedAt: string;
}

export interface DemoSample {
  id: string;
  label: string;
  tag: string;
  language: Language;
  riskBadge: RiskLevel;
  transcript: string;
}

export const DEMO_SAMPLES: DemoSample[] = [
  {
    id: "hinglish-anc",
    label: "Hinglish — High Risk ANC",
    tag: "Self-Correction + BP 140/90",
    language: "Hinglish",
    riskBadge: "HIGH_RISK",
    transcript:
      "Sunita Devi, 6th month, nahi 7th month ANC visit, BP thoda high tha 140 by 90, iron tablets de diye hain, agle hafte PHC bhejna hai.",
  },
  {
    id: "kanglish-newborn",
    label: "Kanglish — Newborn Danger Sign",
    tag: "Fever + Poor Feeding",
    language: "Kanglish",
    riskBadge: "HIGH_RISK",
    transcript:
      "Lakshmi avara magu 12 days old, fever ide mattu feeding kammi aagide, urgent PHC doctor ge refer madbeku.",
  },
  {
    id: "marathi-immunization",
    label: "Marathi-English — Routine Immunization",
    tag: "Pentavalent + Follow-up",
    language: "Marathi-English",
    riskBadge: "ROUTINE",
    transcript:
      "Pooja Patil, 4 months baby, Pentavalent vaccine dili aahe, weight normal aahe, next month follow up.",
  },
];

export interface RxMedication {
  name: string;
  dose: string;
  frequency_code: string;
  frequency_english: string;
  timing_english: string;
  duration: string;
  regional_instruction: string;
}

export interface ExtractedRx {
  patient_name: string;
  age_or_weight: string;
  diagnosis_or_symptoms: string;
  medications: RxMedication[];
  advice: string;
  next_followup_date: string;
  safety_warnings: string[];
  risk_level: RiskLevel;
  clinic_summary: string;
  patient_regional_summary: string;
  parser_mode: ParserMode;
  model_used?: string | null;
  raw_transcript: string;
  language: Language;
}

export interface RxRecord extends Omit<ExtractedRx, "parser_mode" | "model_used"> {
  token: string;
  pin: string;
  rx_path: string;
  created_at: string;
}

export const RX_DEMO_SAMPLES: DemoSample[] = [
  {
    id: "rx-fever-correction",
    label: "Hinglish — Fever Rx + Self-Correction",
    tag: "500mg → 650mg + BD PC",
    language: "Hinglish",
    riskBadge: "ROUTINE",
    transcript:
      "Ramesh Verma, 42 male, viral fever 101, Tab Paracetamol 500mg, nahi 650mg BD PC 3 days, ORS packet aur plenty of fluids.",
  },
  {
    id: "rx-pregnancy-alert",
    label: "Hinglish — Pregnancy Contraindication Check",
    tag: "ANC Safety Alert",
    language: "Hinglish",
    riskBadge: "HIGH_RISK",
    transcript:
      "Geeta Devi, 6th month pregnant ANC, body pain, Tab Ibuprofen 400mg BD PC 3 days.",
  },
  {
    id: "rx-pediatric-alert",
    label: "Kanglish — Pediatric Dose Mismatch",
    tag: "Child Weight Check",
    language: "Kanglish",
    riskBadge: "HIGH_RISK",
    transcript:
      "Aarav, 4 years child 14 kg, fever ide, Tab Paracetamol 650mg TDS PC 3 days.",
  },
];
