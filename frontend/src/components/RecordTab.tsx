import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Save,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { buildWhatsAppReferralUrl } from "../api";
import {
  DEMO_SAMPLES,
  DemoSample,
  ExtractedVisit,
  Language,
  RiskLevel,
  VisitType,
} from "../types";
import {
  getFallbackRegionalLocale,
  getSpeechLocaleForLanguage,
  getSpeechRecognitionCtor,
  speakConfirmation,
  stopSpeaking,
} from "../utils/speech";

interface RecordTabProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  initialSample?: DemoSample | null;
  onInitialSampleConsumed?: () => void;
  isOffline: boolean;
  onExtract: (transcript: string, lang: Language) => Promise<ExtractedVisit | null>;
  onPatchField: (
    current: ExtractedVisit,
    correction: string,
    lang: Language
  ) => Promise<{
    updated: ExtractedVisit;
    patchedFields: string[];
  } | null>;
  onSaveVisit: (record: ExtractedVisit) => Promise<boolean>;
  onQueueOfflineTranscript: (transcript: string, lang: Language) => void;
}

const VISIT_TYPES: VisitType[] = ["ANC", "Newborn", "Immunization", "General"];

export function RecordTab({
  language,
  onLanguageChange,
  initialSample,
  onInitialSampleConsumed,
  isOffline,
  onExtract,
  onPatchField,
  onSaveVisit,
  onQueueOfflineTranscript,
}: RecordTabProps) {
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [burstDetected, setBurstDetected] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [extracted, setExtracted] = useState<ExtractedVisit | null>(null);
  const [muted, setMuted] = useState(false);

  // Single-field voice fix state
  const [fixTranscript, setFixTranscript] = useState("");
  const [isPatching, setIsPatching] = useState(false);
  const [isListeningFix, setIsListeningFix] = useState(false);
  const [patchedHighlight, setPatchedHighlight] = useState<string[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevLengthRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const fixRecognitionRef = useRef<{ stop: () => void } | null>(null);
  const lastConsumedSampleRef = useRef<string | null>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      recognitionRef.current?.stop();
      fixRecognitionRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!initialSample) {
      lastConsumedSampleRef.current = null;
      return;
    }
    if (lastConsumedSampleRef.current === initialSample.id) {
      return;
    }
    lastConsumedSampleRef.current = initialSample.id;
    onLanguageChange(initialSample.language);
    setTranscript(initialSample.transcript);
    prevLengthRef.current = initialSample.transcript.length;
    setBurstDetected(false);
    void runExtraction(initialSample.transcript, initialSample.language);
    onInitialSampleConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSample]);

  const runExtraction = async (textToParse: string, targetLang: Language) => {
    const trimmed = textToParse.trim();
    if (!trimmed) return;

    if (isOffline) {
      onQueueOfflineTranscript(trimmed, targetLang);
      setTranscript("");
      prevLengthRef.current = 0;
      setBurstDetected(false);
      return;
    }

    setIsExtracting(true);
    setPatchedHighlight([]);
    try {
      const result = await onExtract(trimmed, targetLang);
      if (result) {
        setExtracted(result);
        speakConfirmation(result.regional_confirmation_reply, muted);
      }
    } finally {
      setIsExtracting(false);
      setBurstDetected(false);
    }
  };

  const handleTranscriptChange = (nextValue: string) => {
    const delta = nextValue.length - prevLengthRef.current;
    prevLengthRef.current = nextValue.length;
    setTranscript(nextValue);

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    // Wispr Flow burst detection: >= 10 characters injected in a single input event
    if (delta >= 10 && nextValue.trim().length >= 10) {
      setBurstDetected(true);
      debounceTimerRef.current = window.setTimeout(() => {
        void runExtraction(nextValue, language);
      }, 900);
    } else {
      setBurstDetected(false);
    }
  };

  const toggleMainMic = () => {
    setSpeechError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError(
        "Web Speech API is unavailable in this browser. Type, paste, or dictate with Wispr Flow above."
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = getSpeechLocaleForLanguage(language);
      recognition.interimResults = true;
      recognition.continuous = true;

      const basePrefix = transcript ? `${transcript.trim()} ` : "";
      recognition.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
        }
        const nextText = `${basePrefix}${combined}`.trim();
        prevLengthRef.current = nextText.length;
        setTranscript(nextText);
      };

      recognition.onerror = (ev) => {
        if (ev.error !== "aborted") {
          setSpeechError(
            `Mic error (${ev.error}). You can dictate directly with Wispr Flow or try a demo sample.`
          );
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setSpeechError("Could not start microphone. Check browser mic permissions.");
      setIsListening(false);
    }
  };

  const toggleFixMic = () => {
    if (isListeningFix) {
      fixRecognitionRef.current?.stop();
      setIsListeningFix(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError("Web Speech API not supported here — type your fix below.");
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = getSpeechLocaleForLanguage(language);
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const spoken = event.results[0]?.[0]?.transcript || "";
        if (spoken) {
          setFixTranscript(spoken);
        }
      };
      rec.onerror = () => setIsListeningFix(false);
      rec.onend = () => setIsListeningFix(false);
      fixRecognitionRef.current = rec;
      rec.start();
      setIsListeningFix(true);
    } catch {
      setSpeechError("Could not start correction mic. Type your fix below.");
      setIsListeningFix(false);
    }
  };

  const handleDemoClick = (sample: DemoSample) => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onLanguageChange(sample.language);
    setTranscript(sample.transcript);
    prevLengthRef.current = sample.transcript.length;
    setBurstDetected(false);
    void runExtraction(sample.transcript, sample.language);
  };

  const handleApplyFix = async () => {
    if (!extracted || !fixTranscript.trim()) return;
    setIsPatching(true);
    try {
      const res = await onPatchField(extracted, fixTranscript.trim(), language);
      if (res) {
        setExtracted(res.updated);
        setPatchedHighlight(res.patchedFields);
        setFixTranscript("");
        speakConfirmation(res.updated.regional_confirmation_reply, muted);
      }
    } finally {
      setIsPatching(false);
    }
  };

  const handleSave = async () => {
    if (!extracted) return;
    setIsSaving(true);
    try {
      const saved = await onSaveVisit(extracted);
      if (saved) {
        stopSpeaking();
        setExtracted(null);
        setTranscript("");
        prevLengthRef.current = 0;
        setPatchedHighlight([]);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const updateExtractedField = <K extends keyof ExtractedVisit>(
    key: K,
    value: ExtractedVisit[K]
  ) => {
    if (!extracted) return;
    const nextMissing = extracted.missing_fields.filter((f) => {
      if (key === "patient_name" && String(value).trim()) return f !== "patient_name";
      if (key === "visit_type" && String(value).trim()) return f !== "visit_type";
      return true;
    });
    setExtracted({
      ...extracted,
      [key]: value,
      missing_fields: nextMissing,
      missing_field_prompt: nextMissing.length > 0 ? extracted.missing_field_prompt : null,
    });
  };

  const isFieldMissing = (field: string) => extracted?.missing_fields.includes(field) ?? false;
  const isFieldPatched = (field: string) => patchedHighlight.includes(field);

  const fieldRingClass = (field: string) => {
    if (isFieldMissing(field)) {
      return "border-amber-500 bg-amber-50/50 ring-2 ring-amber-400/50";
    }
    if (isFieldPatched(field)) {
      return "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-300/60";
    }
    return "border-slate-300 bg-white focus:border-[#6D28D9] focus:ring-1 focus:ring-[#6D28D9]";
  };

  return (
    <div className="space-y-4">
      {/* Wispr Flow Dictation Dropzone */}
      <section className="stu-card rounded-2xl p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#6D28D9]" />
            <h2 className="text-sm font-bold text-slate-900">
              Voice Dictation Dropzone
            </h2>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            Wispr Flow Ready ({getSpeechLocaleForLanguage(language)} /{" "}
            {getFallbackRegionalLocale(language)})
          </span>
        </div>

        <textarea
          ref={textareaRef}
          autoFocus
          rows={3}
          value={transcript}
          onChange={(e) => handleTranscriptChange(e.target.value)}
          placeholder="Click or speak with Wispr Flow in Hinglish, Kanglish, or Marathi-English... (e.g. 'Sunita Devi, 7th month ANC, BP 140 by 90...')"
          className="w-full resize-none rounded-lg border border-slate-300 bg-[#F8F9FA] p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
        />

        {burstDetected && (
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#6D28D9]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Rapid dictation detected — auto-extracting in 0.9s...</span>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setTranscript("");
              prevLengthRef.current = 0;
              setBurstDetected(false);
              textareaRef.current?.focus();
            }}
            disabled={!transcript && !extracted}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>

          <button
            type="button"
            onClick={() => void runExtraction(transcript, language)}
            disabled={!transcript.trim() || isExtracting}
            className="stu-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Extracting Clinical Fields...</span>
              </>
            ) : isOffline ? (
              <>
                <Save className="h-4 w-4" />
                <span>Queue Dictation Offline</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Extract Visit</span>
              </>
            )}
          </button>
        </div>

        {/* Central Tap to Speak Fallback */}
        <div className="mt-4 flex flex-col items-center border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={toggleMainMic}
            className={`flex h-16 w-16 items-center justify-center rounded-full shadow-md transition active:scale-95 ${
              isListening
                ? "animate-pulse bg-red-600 text-white ring-4 ring-red-200"
                : "bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
            }`}
            aria-label={isListening ? "Stop speaking" : "Tap to Speak"}
          >
            {isListening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
          <span className="mt-1.5 text-xs font-semibold text-slate-700">
            {isListening ? "Listening... Tap to Stop" : "Tap to Speak"}
          </span>

          {speechError && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-xs text-amber-800">
              {speechError}
            </p>
          )}
        </div>

        {/* 3 One-Click Demo Samples */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Quick Demo Visits
          </p>
          <div className="grid gap-2">
            {DEMO_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleDemoClick(sample)}
                className="group rounded-lg border border-slate-200 bg-[#F8F9FA] p-2.5 text-left transition hover:border-[#6D28D9] hover:bg-violet-50/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 group-hover:text-[#6D28D9]">
                    {sample.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      sample.riskBadge === "HIGH_RISK"
                        ? "bg-red-100 text-red-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {sample.tag}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                  "{sample.transcript}"
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Human-in-the-Loop Confirmation Card */}
      {extracted && (
        <section
          className={`stu-card rounded-2xl p-4 ${
            extracted.risk_level === "HIGH_RISK"
              ? "border-red-700 ring-2 ring-red-200"
              : ""
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Review &amp; Confirm Visit Record
              </h3>
              <p className="text-[11px] text-slate-500">
                Extracted via{" "}
                <span className="font-semibold text-slate-700">
                  {extracted.parser_mode === "gemini"
                    ? extracted.model_used || "Gemini AI"
                    : "Clinical Rule-Engine"}
                </span>{" "}
                — verify fields before saving
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${
                extracted.risk_level === "HIGH_RISK"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {extracted.risk_level === "HIGH_RISK" ? (
                <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              {extracted.risk_level === "HIGH_RISK" ? "HIGH RISK" : "ROUTINE"}
            </span>
          </div>

          {/* Missing-field alert */}
          {extracted.missing_fields.length > 0 && extracted.missing_field_prompt && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Missing required info:</p>
                <p>{extracted.missing_field_prompt}</p>
              </div>
            </div>
          )}

          {/* Spoken Read-Back Banner */}
          <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2">
            <p className="text-xs font-medium text-slate-800">
              <span className="font-bold text-[#6D28D9]">Spoken Reply: </span>
              {extracted.regional_confirmation_reply}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  speakConfirmation(extracted.regional_confirmation_reply, false)
                }
                title="Replay spoken confirmation"
                className="rounded-md border border-violet-200 bg-white p-1.5 text-[#6D28D9] hover:bg-violet-100"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !muted;
                  setMuted(nextMuted);
                  if (nextMuted) stopSpeaking();
                }}
                title={muted ? "Unmute auto read-back" : "Mute auto read-back"}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-red-600" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* 7 Structured English Fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Beneficiary Name {isFieldMissing("patient_name") && "*"}
              </label>
              <input
                type="text"
                value={extracted.patient_name}
                onChange={(e) => updateExtractedField("patient_name", e.target.value)}
                placeholder="Enter beneficiary name"
                className={`w-full rounded-lg border px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none ${fieldRingClass(
                  "patient_name"
                )}`}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Visit Type {isFieldMissing("visit_type") && "*"}
              </label>
              <select
                value={extracted.visit_type}
                onChange={(e) =>
                  updateExtractedField("visit_type", e.target.value as VisitType)
                }
                className={`w-full rounded-lg border px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none ${fieldRingClass(
                  "visit_type"
                )}`}
              >
                {VISIT_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Gestation / Age
              </label>
              <input
                type="text"
                value={extracted.gestation_or_age}
                onChange={(e) => updateExtractedField("gestation_or_age", e.target.value)}
                placeholder="e.g. 7th month / 12 days old"
                className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldRingClass(
                  "gestation_or_age"
                )}`}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Next Follow-up Date
              </label>
              <input
                type="date"
                value={extracted.next_followup_date}
                onChange={(e) =>
                  updateExtractedField("next_followup_date", e.target.value)
                }
                className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldRingClass(
                  "next_followup_date"
                )}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Vitals &amp; Symptoms
              </label>
              <input
                type="text"
                value={extracted.vitals_and_symptoms}
                onChange={(e) =>
                  updateExtractedField("vitals_and_symptoms", e.target.value)
                }
                className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldRingClass(
                  "vitals_and_symptoms"
                )}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Interventions Given
              </label>
              <input
                type="text"
                value={extracted.interventions_given}
                onChange={(e) =>
                  updateExtractedField("interventions_given", e.target.value)
                }
                className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldRingClass(
                  "interventions_given"
                )}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Clinical Risk Assessment
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={extracted.risk_level}
                  onChange={(e) =>
                    updateExtractedField("risk_level", e.target.value as RiskLevel)
                  }
                  className={`rounded-lg border px-3 py-2 text-sm font-bold focus:outline-none ${
                    extracted.risk_level === "HIGH_RISK"
                      ? "border-red-300 bg-red-50 text-red-800"
                      : "border-emerald-300 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  <option value="ROUTINE">ROUTINE</option>
                  <option value="HIGH_RISK">HIGH_RISK</option>
                </select>
                <input
                  type="text"
                  value={extracted.risk_reason}
                  onChange={(e) => updateExtractedField("risk_reason", e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Voice Single-Field Correction */}
          <div className="mt-4 rounded-lg border border-slate-200 bg-[#F8F9FA] p-3">
            <p className="mb-1.5 text-xs font-bold text-slate-700">
              Speak a Fix (Patches Only the Mentioned Field)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleFixMic}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                  isListeningFix
                    ? "animate-pulse border-red-400 bg-red-600 text-white"
                    : "border-slate-300 bg-white text-[#6D28D9] hover:bg-violet-50"
                }`}
                title="Speak a single-field correction"
              >
                <Mic className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={fixTranscript}
                onChange={(e) => setFixTranscript(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleApplyFix();
                  }
                }}
                placeholder='e.g. "Name Sangeeta Devi hai" or "BP 130 by 80 hai"'
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#6D28D9] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleApplyFix()}
                disabled={!fixTranscript.trim() || isPatching}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-40"
              >
                {isPatching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Apply Fix"
                )}
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>
                {isOffline ? "Queue Visit Offline" : "Save to Register"}
              </span>
            </button>

            {extracted.risk_level === "HIGH_RISK" && (
              <a
                href={buildWhatsAppReferralUrl(extracted)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Alert PHC Doctor (WhatsApp)</span>
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
