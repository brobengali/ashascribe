import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Pill,
  QrCode,
  RotateCcw,
  Send,
  Sparkles,
  Stethoscope,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { buildPatientRxWhatsAppUrl, encodeRxPayloadHash } from "../api";
import {
  DemoSample,
  ExtractedRx,
  Language,
  RX_DEMO_SAMPLES,
  RxRecord,
} from "../types";
import {
  getFallbackRegionalLocale,
  getSpeechLocaleForLanguage,
  getSpeechRecognitionCtor,
  speakConfirmation,
  stopSpeaking,
} from "../utils/speech";

interface RxTabProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  isOffline: boolean;
  onExtractRx: (transcript: string, lang: Language) => Promise<ExtractedRx | null>;
  onSendRx: (
    rx: Omit<ExtractedRx, "parser_mode" | "model_used"> & { pin?: string }
  ) => Promise<RxRecord | null>;
}

export function RxTab({
  language,
  onLanguageChange,
  isOffline,
  onExtractRx,
  onSendRx,
}: RxTabProps) {
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [burstDetected, setBurstDetected] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const [rx, setRx] = useState<ExtractedRx | null>(null);
  const [viewMode, setViewMode] = useState<"dual" | "clinic" | "patient">("dual");
  const [muted, setMuted] = useState(false);

  // Patient delivery state (QR + 4-digit PIN)
  const [targetPin, setTargetPin] = useState("");
  const [sentRecord, setSentRecord] = useState<RxRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevLengthRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      recognitionRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const runExtraction = async (textToParse: string, targetLang: Language) => {
    const trimmed = textToParse.trim();
    if (!trimmed || isOffline) return;

    setIsExtracting(true);
    setSentRecord(null);
    setQrDataUrl("");
    try {
      const result = await onExtractRx(trimmed, targetLang);
      if (result) {
        setRx(result);
        speakConfirmation(result.patient_regional_summary, muted);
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

    if (delta >= 10 && nextValue.trim().length >= 10 && !isOffline) {
      setBurstDetected(true);
      debounceTimerRef.current = window.setTimeout(() => {
        void runExtraction(nextValue, language);
      }, 900);
    } else {
      setBurstDetected(false);
    }
  };

  const toggleMic = () => {
    setSpeechError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError(
        "Web Speech API unavailable here. Use Wispr Flow dictation or click a sample below."
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = getSpeechLocaleForLanguage(language);
      recognition.interimResults = true;
      recognition.continuous = true;

      const prefix = transcript ? `${transcript.trim()} ` : "";
      recognition.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
        }
        const next = `${prefix}${combined}`.trim();
        prevLengthRef.current = next.length;
        setTranscript(next);
      };
      recognition.onerror = (ev) => {
        if (ev.error !== "aborted") {
          setSpeechError(`Mic error (${ev.error}). Try Wispr Flow or a sample Rx.`);
        }
        setIsListening(false);
      };
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setSpeechError("Could not start microphone. Check browser mic permissions.");
      setIsListening(false);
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

  const handleSendToPatient = async () => {
    if (!rx || isOffline) return;
    setIsSending(true);
    setCopiedLink(false);
    try {
      const cleanPin = /^\d{4}$/.test(targetPin.trim()) ? targetPin.trim() : undefined;
      const saved = await onSendRx({
        patient_name: rx.patient_name,
        age_or_weight: rx.age_or_weight,
        diagnosis_or_symptoms: rx.diagnosis_or_symptoms,
        medications: rx.medications,
        advice: rx.advice,
        next_followup_date: rx.next_followup_date,
        safety_warnings: rx.safety_warnings,
        risk_level: rx.risk_level,
        clinic_summary: rx.clinic_summary,
        patient_regional_summary: rx.patient_regional_summary,
        language: rx.language,
        raw_transcript: rx.raw_transcript,
        ...(cleanPin ? { pin: cleanPin } : {}),
      });
      if (saved) {
        setSentRecord(saved);
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("ashascribe-rx");
          channel.postMessage(saved);
          channel.close();
        }
        const hashUrl = `${window.location.origin}${saved.rx_path}#p=${encodeRxPayloadHash(saved)}`;
        const qr = await QRCode.toDataURL(hashUrl, {
          width: 220,
          margin: 1,
          color: { dark: "#191a23", light: "#ffffff" },
        });
        setQrDataUrl(qr);
      }
    } finally {
      setIsSending(false);
    }
  };

  const shareUrl = sentRecord
    ? `${window.location.origin}${sentRecord.rx_path}#p=${encodeRxPayloadHash(sentRecord)}`
    : "";

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-4">
      {/* Explicit Clinician Role Banner */}
      <div className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#0F766E] bg-[#F0FDFA] px-3.5 py-2.5 shadow-[2px_2px_0_#0F766E]">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-white">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E]">
              Doctor / Nurse Side · Clinician Console
            </p>
            <p className="text-[11px] text-slate-700">
              Speak Rx &amp; vitals here, then send via QR or 4-digit PIN to the{" "}
              <span className="font-mono font-bold text-emerald-700">/rx</span> Patient Side.
            </p>
          </div>
        </div>
      </div>

      {/* Consultation Voice Dropzone */}
      <section className="stu-card rounded-2xl p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#6D28D9]" />
            <h2 className="text-sm font-bold text-slate-900">
              Doctor / Nurse Voice Rx Dropzone
            </h2>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            Shorthand + Safety Net ({getSpeechLocaleForLanguage(language)} /{" "}
            {getFallbackRegionalLocale(language)})
          </span>
        </div>

        <textarea
          ref={textareaRef}
          autoFocus
          rows={3}
          value={transcript}
          onChange={(e) => handleTranscriptChange(e.target.value)}
          placeholder="Speak consultation & medicines (e.g. 'Ramesh Verma, 42 male, fever 101, Tab Paracetamol 500mg, nahi 650mg BD PC 3 days, ORS...')"
          className="w-full resize-none rounded-lg border border-slate-300 bg-[#F8F9FA] p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
        />

        {burstDetected && (
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#6D28D9]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Rapid dictation detected — structuring Rx in 0.9s...</span>
          </div>
        )}

        {isOffline && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
            Offline mode active — go online to send live prescriptions to patient devices.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setTranscript("");
              prevLengthRef.current = 0;
              setRx(null);
              setSentRecord(null);
              textareaRef.current?.focus();
            }}
            disabled={!transcript && !rx}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>

          <button
            type="button"
            onClick={() => void runExtraction(transcript, language)}
            disabled={!transcript.trim() || isExtracting || isOffline}
            className="stu-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Structuring Clean Rx...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Generate Clean Rx</span>
              </>
            )}
          </button>
        </div>

        {/* Tap to Speak */}
        <div className="mt-4 flex flex-col items-center border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={toggleMic}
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
            {isListening ? "Listening... Tap to Stop" : "Tap to Dictate Rx"}
          </span>

          {speechError && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-xs text-amber-800">
              {speechError}
            </p>
          )}
        </div>

        {/* 3 Clinical Rx Demo Samples */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Quick Rx Demo Consultations
          </p>
          <div className="grid gap-2">
            {RX_DEMO_SAMPLES.map((sample) => (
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

      {/* Dual-View Clean Rx Output & Safety Checks */}
      {rx && (
        <section
          className={`stu-card rounded-2xl p-4 ${
            rx.risk_level === "HIGH_RISK" ? "border-red-700 ring-2 ring-red-200" : ""
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Clean Digital Prescription
              </h3>
              <p className="text-[11px] text-slate-500">
                {rx.parser_mode === "gemini"
                  ? `Extracted via ${rx.model_used || "Gemini AI"}`
                  : "Extracted via Clinical Shorthand Engine"}
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${
                rx.risk_level === "HIGH_RISK"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {rx.risk_level === "HIGH_RISK" ? (
                <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              {rx.risk_level === "HIGH_RISK" ? "SAFETY ALERT" : "VERIFIED RX"}
            </span>
          </div>

          {/* Safety-Net Warnings */}
          {rx.safety_warnings.length > 0 && (
            <div
              className={`mb-3 space-y-1.5 rounded-xl border p-3 text-xs ${
                rx.risk_level === "HIGH_RISK"
                  ? "border-red-300 bg-red-50 text-red-900"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
            >
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Clinical Safety-Net Checks ({rx.safety_warnings.length})</span>
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {rx.safety_warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* View Switcher: Dual | Clinic English | Patient Regional */}
          <div className="mb-3 inline-flex w-full rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
            {(
              [
                { key: "dual", label: "Dual View" },
                { key: "clinic", label: "Clinic (English)" },
                { key: "patient", label: `Patient (${rx.language})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setViewMode(opt.key)}
                className={`flex-1 rounded-md py-1.5 transition ${
                  viewMode === opt.key
                    ? "bg-white text-[#6D28D9] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Patient Metadata */}
          <div className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-[#f7f6fa] p-3 text-xs sm:grid-cols-3">
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-500">
                Patient
              </span>
              <input
                type="text"
                value={rx.patient_name}
                onChange={(e) => setRx({ ...rx, patient_name: e.target.value })}
                placeholder="Patient name"
                className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-bold text-slate-900 focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-500">
                Age / Weight
              </span>
              <input
                type="text"
                value={rx.age_or_weight}
                onChange={(e) => setRx({ ...rx, age_or_weight: e.target.value })}
                placeholder="e.g. 42 male / 14 kg"
                className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-slate-800 focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-500">
                Follow-up Date
              </span>
              <input
                type="date"
                value={rx.next_followup_date}
                onChange={(e) =>
                  setRx({ ...rx, next_followup_date: e.target.value })
                }
                className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-slate-800 focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <span className="block text-[10px] font-bold uppercase text-slate-500">
                Clinical Notes / Diagnosis
              </span>
              <input
                type="text"
                value={rx.diagnosis_or_symptoms}
                onChange={(e) =>
                  setRx({ ...rx, diagnosis_or_symptoms: e.target.value })
                }
                className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-slate-800 focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
          </div>

          {/* Medications List */}
          <div className="space-y-2.5">
            {rx.medications.map((med, idx) => (
              <div
                key={`${med.name}-${idx}`}
                className="rounded-xl border border-slate-200 bg-white p-3"
              >
                {(viewMode === "dual" || viewMode === "clinic") && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-[#6D28D9]">
                        <Pill className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {med.name} {med.dose ? `· ${med.dose}` : ""}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      {(med.frequency_english || med.frequency_code) && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-800">
                          {med.frequency_english || med.frequency_code}
                        </span>
                      )}
                      {med.timing_english && (
                        <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[#6D28D9]">
                          {med.timing_english}
                        </span>
                      )}
                      {med.duration && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
                          {med.duration}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {(viewMode === "dual" || viewMode === "patient") &&
                  med.regional_instruction && (
                    <p
                      className={`text-xs font-medium text-slate-700 ${
                        viewMode === "dual"
                          ? "mt-2 border-t border-slate-100 pt-2"
                          : ""
                      }`}
                    >
                      <span className="font-bold text-[#6D28D9]">
                        Patient ({rx.language}):{" "}
                      </span>
                      {med.regional_instruction}
                    </p>
                  )}
              </div>
            ))}
          </div>

          {/* Patient Audio Read-Back Strip */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2.5">
            <p className="text-xs font-medium text-slate-800">
              <span className="font-bold text-[#6D28D9]">Patient Audio: </span>
              {rx.patient_regional_summary}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => speakConfirmation(rx.patient_regional_summary, false)}
                title="Play patient instructions"
                className="rounded-md border border-violet-200 bg-white p-1.5 text-[#6D28D9] hover:bg-violet-100"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (next) stopSpeaking();
                }}
                title={muted ? "Unmute" : "Mute"}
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

          {/* Send to Patient Mobile Controls */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-[#f7f6fa] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700">
                Patient&apos;s <span className="font-mono text-[#6D28D9]">/rx</span> Screen Code (optional — leave blank to auto-generate a random Clinic PIN + QR)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={targetPin}
                onChange={(e) => setTargetPin(e.target.value.replace(/\D/g, ""))}
                placeholder="Auto PIN"
                className="w-28 rounded-lg border-[1.5px] border-[#191a23]/30 bg-white px-2.5 py-1.5 text-center font-mono text-sm font-bold tracking-widest text-[#6D28D9] focus:border-[#6D28D9] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSendToPatient()}
              disabled={isSending || isOffline}
              className="stu-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold disabled:opacity-50"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>Send to Patient Mobile (QR + Live PIN)</span>
            </button>
          </div>

          {/* QR Code + Live PIN Sharing Card */}
          {sentRecord && (
            <div className="stu-card-purple mt-4 rounded-2xl p-4 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
                <QrCode className="h-4 w-4" />
                <span>Ready on Patient Mobile</span>
              </div>

              <p className="mt-1 text-xs text-slate-700">
                Patient scans QR with phone camera, or opens{" "}
                <span className="font-mono font-bold">/rx</span> and enters this randomly generated PIN:
              </p>

              <p className="mt-2 inline-block rounded-xl border-[1.5px] border-[#191a23] bg-white px-5 py-2 font-mono text-2xl font-extrabold tracking-[0.25em] text-[#6D28D9] shadow-[2px_2px_0_#191a23]">
                {sentRecord.pin}
              </p>

              {qrDataUrl && (
                <div className="mt-3 flex justify-center">
                  <img
                    src={qrDataUrl}
                    alt="QR code for patient digital prescription"
                    className="h-44 w-44 rounded-xl border-[1.5px] border-[#191a23] bg-white p-2 shadow-[3px_3px_0_#191a23]"
                  />
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="stu-btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copied Link</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Rx Link</span>
                    </>
                  )}
                </button>

                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stu-btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Patient View</span>
                </a>

                <a
                  href={buildPatientRxWhatsAppUrl({
                    patient_name: sentRecord.patient_name,
                    clinic_summary: sentRecord.clinic_summary,
                    patient_regional_summary: sentRecord.patient_regional_summary,
                    rx_url: shareUrl,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#191a23] bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-[2px_2px_0_#191a23] hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp Rx</span>
                </a>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
