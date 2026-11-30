import { ArrowRight, CheckCircle2, Mic, ShieldAlert } from "lucide-react";
import { DEMO_SAMPLES, DemoSample, HealthStatus } from "../types";

interface HomePageProps {
  health: HealthStatus | null;
  totalVisits: number;
  onNavigate: (path: string) => void;
  onLaunchApp: (sample?: DemoSample) => void;
}

export function HomePage({
  health,
  totalVisits,
  onNavigate,
  onLaunchApp,
}: HomePageProps) {
  return (
    <>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-[#F8F9FA]">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-8 sm:py-24 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#0F766E]">
              · Frontline Public Health : RCH / ANMOL Voice Record
            </p>

            <h1 className="mt-5 text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-slate-900 sm:text-6xl lg:text-[4.25rem]">
              One voice.
              <br />
              Zero typing.
              <br />
              Every visit logged.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Indian ASHA workers speak naturally in Hinglish, Kanglish, or
              Marathi-English. AshaScribe extracts standardized English RCH
              registers, flags maternal and newborn danger signs, and syncs
              offline.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onLaunchApp()}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#0F766E] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59]"
              >
                <Mic className="h-4 w-4" />
                <span>Launch Voice Logger</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="/workflow"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/workflow");
                }}
                className="inline-flex items-center gap-2 border-b border-slate-900 pb-0.5 text-sm font-semibold text-slate-900 transition hover:border-[#0F766E] hover:text-[#0F766E]"
              >
                Explore the workflow
              </a>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-slate-500">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#0F766E]" />
                {health?.mode === "gemini"
                  ? `AI Active (${health.active_model || "Gemini"})`
                  : "Zero-Key Offline Rule-Engine"}
              </span>
              <span>{totalVisits} visits in register</span>
              <span>Wispr Flow + Web Speech Ready</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                  Try a Voice Sample
                </span>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E]">
                  1-Click Demo
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {DEMO_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onLaunchApp(sample)}
                    className="group w-full rounded-xl border border-slate-200 bg-[#F8F9FA] p-3 text-left transition hover:border-[#0F766E] hover:bg-teal-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 group-hover:text-[#0F766E]">
                        {sample.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sample.riskBadge === "HIGH_RISK"
                            ? "bg-red-100 text-red-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {sample.riskBadge === "HIGH_RISK" ? "HIGH RISK" : "ROUTINE"}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      "{sample.transcript}"
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Navigation Cards to Dedicated Pages */}
      <section className="border-b border-slate-200 bg-white py-16">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-8 md:grid-cols-3">
          <a
            href="/workflow"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/workflow");
            }}
            className="group rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6 transition hover:border-[#0F766E]"
          >
            <p className="font-mono text-xs text-[#0F766E]">01 / WORKFLOW</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900 group-hover:text-[#0F766E]">
              Field-to-Register Pipeline
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              See how Hinglish, Kanglish, and Marathi-English speech moves through
              self-correction, read-back, and offline sync.
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
              View workflow <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </a>

          <a
            href="/clinical-record"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/clinical-record");
            }}
            className="group rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6 transition hover:border-[#0F766E]"
          >
            <p className="font-mono text-xs text-[#0F766E]">02 / SCHEMA &amp; TRIAGE</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900 group-hover:text-[#0F766E]">
              7-Field Clinical Record
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Inspect every standardized RCH/ANMOL field and the deterministic
              high-risk maternal and newborn rules.
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
              Explore schema <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </a>

          <a
            href="/faqs"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/faqs");
            }}
            className="group rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6 transition hover:border-[#0F766E]"
          >
            <p className="font-mono text-xs text-[#0F766E]">03 / QUESTIONS</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900 group-hover:text-[#0F766E]">
              Offline, Privacy &amp; Alerts
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Learn how zero-key startup, single-field voice fixes, and WhatsApp
              PHC doctor referrals work in practice.
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
              Read FAQs <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </a>
        </div>
      </section>

      {/* Highlighted CTA Band */}
      <section className="bg-[#0F766E] py-16 text-white sm:py-20">
        <div className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-8">
          <ShieldAlert className="h-8 w-8 text-teal-200" />
          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">
            Start logging home visits by voice—online or offline.
          </h2>
          <p className="mt-3 max-w-xl text-sm text-teal-100 sm:text-base">
            No login wall. Pre-seeded RCH register and follow-up checklist ready
            to test immediately.
          </p>
          <button
            type="button"
            onClick={() => onLaunchApp()}
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-[#0F766E] shadow-sm transition hover:bg-teal-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Open Voice Logger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </>
  );
}
