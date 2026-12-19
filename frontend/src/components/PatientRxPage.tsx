import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Pill,
  Radio,
  RefreshCw,
  Smartphone,
  Stethoscope,
  UserCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  decodeRxPayloadHash,
  fetchRxByPin,
  fetchRxByToken,
  getRxStreamUrl,
} from "../api";
import { RxRecord } from "../types";
import { speakConfirmation, stopSpeaking } from "../utils/speech";

interface PatientRxPageProps {
  token?: string;
  onNavigateHome: () => void;
  onSwitchToDoctor?: () => void;
}

function generateRandomPairingPin(): string {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(1000 + (arr[0] % 9000));
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function PatientRxPage({
  token,
  onNavigateHome,
  onSwitchToDoctor,
}: PatientRxPageProps) {
  const [rx, setRx] = useState<RxRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState<string | null>(null);

  const [screenCode, setScreenCode] = useState<string>(() =>
    token ? "" : generateRandomPairingPin()
  );
  const [pinInput, setPinInput] = useState("");
  const [activeListenPin, setActiveListenPin] = useState<string>(() =>
    token ? "" : screenCode
  );
  const [waitingLive, setWaitingLive] = useState(!token);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const hashFallback = decodeRxPayloadHash(window.location.hash);
    if (hashFallback) {
      setRx(hashFallback);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    fetchRxByToken(token)
      .then((data) => {
        if (!cancelled) {
          setRx(data);
        }
      })
      .catch((err) => {
        if (!cancelled && !hashFallback) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load this prescription."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      stopSpeaking();
    };
  }, [token]);

  // Live SSE + poll + same-browser BroadcastChannel listener when waiting on an active 4-digit PIN/code
  useEffect(() => {
    if (!waitingLive || !/^\d{4}$/.test(activeListenPin)) return;

    const deliver = (record: RxRecord) => {
      setRx(record);
      setWaitingLive(false);
      speakConfirmation(record.patient_regional_summary, muted);
    };

    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("ashascribe-rx")
        : null;
    if (channel) {
      channel.onmessage = (ev: MessageEvent<RxRecord>) => {
        if (ev.data && ev.data.pin === activeListenPin) {
          deliver(ev.data);
        }
      };
    }

    const es = new EventSource(getRxStreamUrl(activeListenPin));
    es.addEventListener("rx", (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as RxRecord;
        deliver(parsed);
      } catch {
        // Ignore malformed SSE event
      }
    });

    const checkPin = () => {
      void fetchRxByPin(activeListenPin)
        .then((data) => deliver(data))
        .catch(() => {
          // Still waiting for doctor to send
        });
    };

    const pollId = window.setInterval(checkPin, 2000);

    return () => {
      channel?.close();
      es.close();
      window.clearInterval(pollId);
    };
  }, [waitingLive, activeListenPin, muted]);

  const handlePinLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setError("Enter the 4-digit PIN shown on the doctor's screen after they click Send.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await fetchRxByPin(pinInput);
      setRx(data);
      setWaitingLive(false);
      speakConfirmation(data.patient_regional_summary, muted);
    } catch {
      // Not sent yet — switch live listener onto the entered Doctor PIN!
      setActiveListenPin(pinInput);
      setWaitingLive(true);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateCode = () => {
    const fresh = generateRandomPairingPin();
    setScreenCode(fresh);
    setActiveListenPin(fresh);
    setWaitingLive(true);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#ECFDF5]/60 px-4 py-6 text-[#191a23]">
      <div className="mx-auto max-w-lg space-y-4">
        {/* Distinct Patient Side Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="stu-btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Home</span>
            </button>

            {onSwitchToDoctor && (
              <button
                type="button"
                onClick={onSwitchToDoctor}
                className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#0F766E] bg-white px-3 py-1.5 text-xs font-bold text-[#0F766E] transition hover:bg-teal-50"
              >
                <Stethoscope className="h-3.5 w-3.5" />
                <span>Doctor Side</span>
              </button>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-emerald-700 bg-emerald-600 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white shadow-[2px_2px_0_#191a23]">
            <UserCheck className="h-3.5 w-3.5" />
            Patient Side
          </span>
        </div>

        {/* Pairing / PIN Card when no Rx loaded yet */}
        {!rx && !loading && (
          <section className="stu-card rounded-2xl border-t-4 border-t-emerald-600 p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-emerald-100 text-emerald-700">
              <Smartphone className="h-7 w-7" />
            </div>
            <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
              Patient Mobile Receiver (/rx)
            </p>
            <h1 className="mt-1 text-xl font-bold text-[#191a23]">
              Receive Your Prescription
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Show your auto-generated Screen Code to the doctor, or enter the
              PIN / scan QR generated on the doctor&apos;s screen.
            </p>

            {/* Option 1: Live Auto-Generated Screen Code */}
            <div className="mt-5 rounded-2xl border-[1.5px] border-emerald-700 bg-emerald-50/70 p-4 shadow-[3px_3px_0_#065f46]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Your Live Screen Code
                </span>
                <button
                  type="button"
                  onClick={handleRegenerateCode}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-700/30 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>New Code</span>
                </button>
              </div>
              <p className="mt-2 font-mono text-3xl font-extrabold tracking-[0.3em] text-[#191a23]">
                {screenCode}
              </p>
              {waitingLive && (
                <div className="mt-3 space-y-1">
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white px-3.5 py-1 text-xs font-bold text-emerald-800">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    <span>Listening live on code {activeListenPin}...</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Tell the doctor to type{" "}
                    <span className="font-mono font-bold text-emerald-800">
                      {activeListenPin}
                    </span>{" "}
                    on the <strong>Doctor Side</strong> and click Send.
                  </p>
                </div>
              )}
            </div>

            {/* Option 2: Doctor Already Hit Send -> Enter Doctor's Generated PIN */}
            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="text-xs font-bold text-slate-700">
                Or did the doctor already click Send? Enter the PIN shown on
                their screen:
              </p>
              <form onSubmit={(e) => void handlePinLookup(e)} className="mt-3 space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/\D/g, ""));
                  }}
                  placeholder="Doctor's PIN"
                  className="w-48 rounded-xl border-[1.5px] border-[#191a23] bg-[#F8F9FA] px-4 py-2.5 text-center font-mono text-xl font-extrabold tracking-[0.2em] text-emerald-800 focus:bg-white focus:outline-none"
                />
                <div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-[#191a23] bg-emerald-600 px-7 py-2.5 text-sm font-bold text-white shadow-[3px_3px_0_#191a23] transition hover:-translate-y-0.5 hover:bg-emerald-700"
                  >
                    <span>Fetch with Doctor PIN</span>
                  </button>
                </div>
              </form>
            </div>

            {error && (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                {error}
              </p>
            )}
          </section>
        )}

        {loading && (
          <div className="stu-card flex flex-col items-center rounded-2xl p-10 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Loading digital prescription...
            </p>
          </div>
        )}

        {/* Received Clean Patient Prescription */}
        {rx && (
          <article className="stu-card overflow-hidden rounded-2xl">
            <div className="border-b-[1.5px] border-[#191a23] bg-emerald-700 px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-100">
                    Patient Digital Prescription · PIN {rx.pin}
                  </p>
                  <h1 className="mt-1 text-xl font-extrabold">{rx.patient_name}</h1>
                  <p className="mt-0.5 text-xs text-emerald-50">
                    {rx.age_or_weight ? `${rx.age_or_weight} · ` : ""}
                    {rx.diagnosis_or_symptoms}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    rx.risk_level === "HIGH_RISK"
                      ? "border-red-200 bg-red-100 text-red-900"
                      : "border-emerald-200 bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {rx.risk_level === "HIGH_RISK" ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  {rx.risk_level === "HIGH_RISK" ? "SPECIAL CARE" : "ROUTINE"}
                </span>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {/* Prominent Listen Button */}
              <div className="stu-card-purple rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#6D28D9]">
                    Simple Guide ({rx.language})
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        speakConfirmation(rx.patient_regional_summary, false)
                      }
                      className="stu-btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Listen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !muted;
                        setMuted(next);
                        if (next) stopSpeaking();
                      }}
                      aria-label={muted ? "Unmute audio" : "Mute audio"}
                      className="rounded-full border border-[#191a23]/20 bg-white p-1.5 text-slate-700"
                    >
                      {muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-red-600" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <p className="mt-2.5 text-sm font-semibold leading-relaxed text-[#191a23]">
                  {rx.patient_regional_summary}
                </p>
              </div>

              {/* Safety Warnings */}
              {rx.safety_warnings.length > 0 && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  <p className="font-bold">Doctor / Safety Notes:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {rx.safety_warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Medicine Cards */}
              <div className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Medicines ({rx.medications.length})
                </h2>
                {rx.medications.map((m, idx) => (
                  <div
                    key={`${m.name}-${idx}`}
                    className="rounded-xl border-[1.5px] border-[#191a23] bg-white p-3.5 shadow-[2px_2px_0_#191a23]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Pill className="h-4 w-4 text-[#6D28D9]" />
                        <span className="text-base font-bold text-[#191a23]">
                          {m.name} {m.dose ? `(${m.dose})` : ""}
                        </span>
                      </div>
                      {m.duration && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          {m.duration}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {[m.frequency_english, m.timing_english]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {m.regional_instruction && (
                      <p className="mt-2 rounded-lg bg-[#f7f6fa] px-3 py-2 text-sm font-semibold text-[#191a23]">
                        {m.regional_instruction}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Advice & Follow-up */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#f7f6fa] px-3.5 py-3 text-xs">
                <div>
                  <span className="font-bold text-slate-800">Advice: </span>
                  <span className="text-slate-700">{rx.advice}</span>
                </div>
                {rx.next_followup_date && (
                  <span className="inline-flex items-center gap-1 font-bold text-[#6D28D9]">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Follow-up: {rx.next_followup_date}
                  </span>
                )}
              </div>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    const fresh = generateRandomPairingPin();
                    setScreenCode(fresh);
                    setActiveListenPin(fresh);
                    setPinInput("");
                    setRx(null);
                    setWaitingLive(true);
                    setError(null);
                  }}
                  className="stu-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
                >
                  <span>Connect Another PIN</span>
                </button>
              </div>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
