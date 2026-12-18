import type {
  ExtractedRx,
  ExtractedVisit,
  HealthStatus,
  Language,
  PatchFieldResponse,
  RxRecord,
  VisitRecord,
} from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 20000;

function extractErrorMessage(rawText: string, status: number): string {
  if (!rawText) return `Request failed (${status})`;
  try {
    const parsed = JSON.parse(rawText) as {
      detail?: string | Array<{ msg?: string }>;
    };
    if (typeof parsed.detail === "string" && parsed.detail.trim()) {
      return parsed.detail;
    }
    if (Array.isArray(parsed.detail) && parsed.detail[0]?.msg) {
      return parsed.detail[0].msg;
    }
  } catch {
    // Non-JSON error body (e.g. HTML gateway page)
  }
  return rawText.startsWith("<") ? `Server error (${status}). Please retry.` : rawText;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      signal: controller.signal,
      ...init,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(extractErrorMessage(text, res.status));
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Request timed out. Please retry or switch to Offline Queue.");
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function fetchHealth(): Promise<HealthStatus> {
  return requestJson<HealthStatus>("/api/health");
}

export function extractVisit(
  transcript: string,
  language: Language,
  model?: string
): Promise<ExtractedVisit> {
  return requestJson<ExtractedVisit>("/api/extract", {
    method: "POST",
    body: JSON.stringify({ transcript, language, ...(model ? { model } : {}) }),
  });
}

export function patchVisitField(
  currentRecord: ExtractedVisit,
  correctionTranscript: string,
  language: Language,
  model?: string
): Promise<PatchFieldResponse> {
  return requestJson<PatchFieldResponse>("/api/patch-field", {
    method: "POST",
    body: JSON.stringify({
      current_record: currentRecord,
      correction_transcript: correctionTranscript,
      language,
      ...(model ? { model } : {}),
    }),
  });
}

export function fetchVisits(): Promise<VisitRecord[]> {
  return requestJson<VisitRecord[]>("/api/visits");
}

export function createVisit(
  payload: Omit<VisitRecord, "id" | "visit_date" | "followup_completed" | "created_at">
): Promise<VisitRecord> {
  return requestJson<VisitRecord>("/api/visits", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function toggleFollowup(visitId: number, completed: boolean): Promise<VisitRecord> {
  return requestJson<VisitRecord>(`/api/visits/${visitId}/followup`, {
    method: "PATCH",
    body: JSON.stringify({ completed }),
  });
}

export function deleteVisit(visitId: number): Promise<{ status: string }> {
  return requestJson<{ status: string }>(`/api/visits/${visitId}`, {
    method: "DELETE",
  });
}

export function getCsvExportUrl(): string {
  return `${API_BASE}/api/visits/export/csv`;
}

export function buildWhatsAppReferralUrl(visit: {
  patient_name: string;
  visit_type: string;
  gestation_or_age: string;
  vitals_and_symptoms: string;
  interventions_given: string;
  risk_reason: string;
  next_followup_date: string;
}): string {
  const clean = (val: string) => val.replace(/[\r\n\t]+/g, " ").trim();
  const lines = [
    "*ASHA HIGH-RISK REFERRAL ALERT (AshaScribe)*",
    `Patient: ${clean(visit.patient_name) || "Unnamed"}`,
    `Visit Type: ${clean(visit.visit_type)}${visit.gestation_or_age ? ` (${clean(visit.gestation_or_age)})` : ""}`,
    `Vitals & Symptoms: ${clean(visit.vitals_and_symptoms) || "N/A"}`,
    `Risk Reason: ${clean(visit.risk_reason) || "High-risk clinical flag"}`,
    `Interventions Given: ${clean(visit.interventions_given) || "N/A"}`,
    `Next Follow-up: ${clean(visit.next_followup_date) || "Immediate"}`,
    "Please prioritize at PHC.",
  ];
  const phcNumber = (import.meta.env.VITE_PHC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const base = phcNumber ? `https://wa.me/${phcNumber}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function extractRx(
  transcript: string,
  language: Language,
  model?: string
): Promise<ExtractedRx> {
  return requestJson<ExtractedRx>("/api/rx/extract", {
    method: "POST",
    body: JSON.stringify({ transcript, language, ...(model ? { model } : {}) }),
  });
}

export function sendRxToPatient(
  rx: Omit<ExtractedRx, "parser_mode" | "model_used"> & { pin?: string }
): Promise<RxRecord> {
  return requestJson<RxRecord>("/api/rx/send", {
    method: "POST",
    body: JSON.stringify(rx),
  });
}

export function fetchRxByToken(token: string): Promise<RxRecord> {
  return requestJson<RxRecord>(`/api/rx/${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
}

export function fetchRxByPin(pin: string): Promise<RxRecord> {
  return requestJson<RxRecord>(`/api/rx/pin/${encodeURIComponent(pin)}`, {
    cache: "no-store",
  });
}

export function getRxStreamUrl(pin: string, after = ""): string {
  const qs = after ? `?after=${encodeURIComponent(after)}` : "";
  return `${API_BASE}/api/rx/stream/${encodeURIComponent(pin)}${qs}`;
}

export function encodeRxPayloadHash(record: RxRecord): string {
  const bytes = new TextEncoder().encode(JSON.stringify(record));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeRxPayloadHash(hash: string): RxRecord | null {
  try {
    const match = hash.match(/#p=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    const base64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as RxRecord;
    if (parsed && typeof parsed.token === "string" && Array.isArray(parsed.medications)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildPatientRxWhatsAppUrl(rx: {
  patient_name: string;
  clinic_summary: string;
  patient_regional_summary: string;
  rx_url?: string;
}): string {
  const parts = [
    `*Digital Prescription (AshaScribe)*`,
    rx.clinic_summary,
    "",
    `Patient Guide: ${rx.patient_regional_summary}`,
    rx.rx_url ? `Open Digital Rx: ${rx.rx_url}` : "",
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(parts.join("\n"))}`;
}
