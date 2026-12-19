import { ArrowRight, ChevronDown, Mic, Smartphone, Stethoscope } from "lucide-react";
import { DEMO_SAMPLES, DemoSample } from "../types";

interface HomePageProps {
  totalVisits: number;
  onNavigate: (path: string) => void;
  onLaunchApp: (sample?: DemoSample) => void;
}

const FLOW_CHIPS = [
  { num: "1", text: "Speaks in Hinglish / regional" },
  { num: "2", text: "Extracts 7 RCH fields" },
  { num: "3", text: "Flags high-risk danger signs" },
  { num: "4", text: "Syncs offline & alerts PHC" },
];

export function HomePage({
  totalVisits,
  onNavigate,
  onLaunchApp,
}: HomePageProps) {
  return (
    <div>
      {/* Full-bleed Opening Hero with Cartoonish ASHA Workers Background */}
      <section className="relative overflow-hidden border-b border-[#191a23]/10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat opacity-35 sm:opacity-40"
          style={{ backgroundImage: "url('/asha-workers-bg.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f7f6fa]/70 via-[#f7f6fa]/55 to-[#f7f6fa]/95"
        />

        <div className="relative mx-auto flex max-w-[1120px] flex-col items-center px-4 pb-16 pt-10 text-center sm:px-6 sm:pb-20 sm:pt-14">
          {/* Central Agent Emblem + 4 Floating Numbered Step Chips */}
          <div className="relative flex w-full max-w-2xl flex-col items-center">
            <div className="mb-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
              {FLOW_CHIPS.map((chip) => (
                <div
                  key={chip.num}
                  className="stu-card flex items-center gap-2.5 rounded-full px-3.5 py-2 text-left"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-[#EDE9FE] font-mono text-xs font-bold text-[#6D28D9]">
                    {chip.num}
                  </span>
                  <span className="text-xs font-semibold text-[#191a23] sm:text-sm">
                    {chip.text}
                  </span>
                </div>
              ))}
            </div>

            {/* Central Pulsing Voice Orb */}
            <button
              type="button"
              onClick={() => onLaunchApp()}
              aria-label="Open voice logger"
              className="group relative flex h-24 w-24 items-center justify-center rounded-full border-[2px] border-[#191a23] bg-white shadow-[4px_4px_0_#191a23] transition hover:-translate-y-0.5 hover:bg-[#F6F2FF]"
            >
              <span className="absolute -inset-2 rounded-full border border-dashed border-[#6D28D9]/40" />
              <Mic className="h-10 w-10 text-[#6D28D9] transition group-hover:scale-110" />
            </button>
          </div>

          <h1 className="mt-7 max-w-3xl text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-[#191a23] sm:text-6xl">
            Log home visits by voice.
            <br />
            Skip the{" "}
            <span className="relative inline-block text-[#6D28D9]">
              English portal
              <svg
                viewBox="0 0 200 14"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute -bottom-1.5 left-0 h-3 w-full text-[#8B5CF6]"
              >
                <path
                  d="M3 9 C 40 2, 78 13, 118 7 S 176 3, 197 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            .
          </h1>

          <p className="mt-6 max-w-xl text-base font-medium leading-relaxed text-slate-700 sm:text-lg">
            Speak naturally in Hinglish, Kanglish, or Marathi-English after any
            maternal, newborn, or immunization visit. AshaScribe extracts
            standardized RCH fields and flags danger signs automatically.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onLaunchApp()}
              className="stu-btn-primary inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-base font-bold"
            >
              <Mic className="h-5 w-5" />
              <span>Try for free</span>
            </button>

            <a
              href="/workflow"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/workflow");
              }}
              className="stu-btn-secondary inline-flex items-center gap-1.5 rounded-full px-5 py-3.5 text-sm font-bold"
            >
              <span>How it works</span>
              <ChevronDown className="h-4 w-4 -rotate-90" />
            </a>
          </div>

          {/* 3 Distinct Role Portals: ASHA Worker | Doctor / Nurse Side | Patient Side */}
          <div className="mt-10 grid w-full max-w-4xl gap-4 text-left sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onLaunchApp()}
              className="stu-card group flex flex-col justify-between rounded-2xl border-t-4 border-t-[#6D28D9] p-4 transition hover:-translate-y-0.5"
            >
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6D28D9]">
                  <Mic className="h-3 w-3" /> ASHA Field Worker
                </span>
                <h2 className="mt-2.5 text-base font-bold text-[#191a23]">
                  Visit Voice Register
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Log maternal, newborn &amp; immunization visits into RCH / ANMOL by voice.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#6D28D9]">
                Open ASHA Logger <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("/app/rx")}
              className="stu-card group flex flex-col justify-between rounded-2xl border-t-4 border-t-[#0F766E] p-4 transition hover:-translate-y-0.5"
            >
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                  <Stethoscope className="h-3 w-3" /> Doctor / Nurse Side
                </span>
                <h2 className="mt-2.5 text-base font-bold text-[#191a23]">
                  Clinician Rx Console
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Dictate prescriptions, normalize OD/BD/TDS shorthand &amp; push QR/PIN to patients.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#0F766E]">
                Open Doctor Console <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("/rx")}
              className="stu-card group flex flex-col justify-between rounded-2xl border-t-4 border-t-emerald-600 p-4 transition hover:-translate-y-0.5"
            >
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  <Smartphone className="h-3 w-3" /> Patient Side
                </span>
                <h2 className="mt-2.5 text-base font-bold text-[#191a23]">
                  Receive Digital Rx
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Open on patient&apos;s phone via Screen Code, Doctor PIN, or QR scan + voice guide.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                Open Patient Receiver <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1120px] px-4 pb-20 pt-12 sm:px-6">
        {/* 3 Hard-Shadow Stat Cards (Studojo #proof pattern) */}
        <section className="grid gap-5 sm:grid-cols-3">
        <div className="stu-card rounded-2xl p-6">
          <p className="text-4xl font-extrabold tracking-tight text-[#6D28D9]">7</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-700">
            Standardized RCH / ANMOL English fields extracted per voice visit
          </p>
        </div>
        <div className="stu-card rounded-2xl p-6">
          <p className="text-4xl font-extrabold tracking-tight text-[#6D28D9]">3</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-700">
            Code-mixed Indian languages (Hinglish, Kanglish, Marathi-English)
          </p>
        </div>
        <div className="stu-card rounded-2xl p-6">
          <p className="text-4xl font-extrabold tracking-tight text-[#6D28D9]">
            {totalVisits}
          </p>
          <p className="mt-1.5 text-sm font-semibold text-slate-700">
            Visits currently stored in SQLite with 1-click CSV export
          </p>
        </div>
      </section>

      {/* Try a Live Demo Visit (Opens /app/record & extracts immediately) */}
      <section className="mt-16">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#191a23] sm:text-3xl">
              Test a real field transcript
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Click any sample to open the Voice Logger and watch extraction + risk triage live.
            </p>
          </div>
          <a
            href="/clinical-record"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/clinical-record");
            }}
            className="inline-flex items-center gap-1 text-sm font-bold text-[#6D28D9] hover:underline"
          >
            Inspect 7-field schema <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {DEMO_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onLaunchApp(sample)}
              className="stu-card group flex flex-col justify-between rounded-2xl p-5 text-left transition hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-[#191a23]/20 bg-[#f7f8fa] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {sample.language}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      sample.riskBadge === "HIGH_RISK"
                        ? "border-red-300 bg-red-50 text-red-800"
                        : "border-emerald-300 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {sample.riskBadge === "HIGH_RISK" ? "HIGH RISK" : "ROUTINE"}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#191a23] group-hover:text-[#6D28D9]">
                  {sample.label}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  "{sample.transcript}"
                </p>
              </div>

              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#6D28D9]">
                Run in Voice Logger <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
