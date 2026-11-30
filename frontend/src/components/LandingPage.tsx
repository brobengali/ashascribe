import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Baby,
  CheckCircle2,
  ClipboardCheck,
  Mic,
  Plus,
  ShieldAlert,
  Stethoscope,
  Syringe,
  WifiOff,
} from "lucide-react";
import { DEMO_SAMPLES, DemoSample, HealthStatus } from "../types";

interface LandingPageProps {
  health: HealthStatus | null;
  totalVisits: number;
  onLaunchApp: (sample?: DemoSample) => void;
}

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Speak Naturally",
    text: "Dictate in Hinglish, Kanglish, or Marathi-English using Wispr Flow or the built-in browser mic.",
    icon: Mic,
  },
  {
    num: "02",
    title: "Resolve Corrections",
    text: "Mid-sentence edits like '6th month, nahi 7th month' are resolved automatically before structuring.",
    icon: Activity,
  },
  {
    num: "03",
    title: "Verify & Read Back",
    text: "Review 7 standardized English RCH/ANMOL fields with regional spoken confirmation and Speak-a-Fix.",
    icon: ClipboardCheck,
  },
  {
    num: "04",
    title: "Sync & Refer",
    text: "Save offline when rural networks drop, alert PHC doctors on WhatsApp for high-risk visits, or export CSV.",
    icon: WifiOff,
  },
];

const CLINICAL_FIELDS = [
  {
    idx: "01",
    label: "Beneficiary Name",
    tag: "Identity",
    sample: "Sunita Devi · Baby of Lakshmi",
    description: "Extracted directly from natural speech, including regional relation phrases like 'avara magu'.",
  },
  {
    idx: "02",
    label: "Visit Type",
    tag: "RCH Category",
    sample: "ANC · Newborn · Immunization",
    description: "Automatically classified into Antenatal Care, HBNC Newborn, Immunization, or General checkup.",
  },
  {
    idx: "03",
    label: "Gestation / Age",
    tag: "Timeline",
    sample: "7th month · 12 days old",
    description: "Normalizes pregnancy months, newborn days, and infant weeks with self-correction handling.",
  },
  {
    idx: "04",
    label: "Vitals & Symptoms",
    tag: "Clinical",
    sample: "BP 140/90 mmHg, Fever, Poor feeding",
    description: "Standardizes blood pressure readings, birth weights, fever, edema, and feeding observations.",
  },
  {
    idx: "05",
    label: "Interventions Given",
    tag: "Action",
    sample: "IFA tablets given; Pentavalent-1; PHC referral",
    description: "Captures iron/folic acid supplementation, vaccines administered, ORS, and referrals.",
  },
  {
    idx: "06",
    label: "Risk Triage",
    tag: "Safety Net",
    sample: "HIGH_RISK — BP >= 140/90 threshold",
    description: "Deterministic clinical rules flag maternal hypertension and newborn danger signs in every mode.",
  },
  {
    idx: "07",
    label: "Next Follow-up",
    tag: "Schedule",
    sample: "ISO date + Overdue / 7-Day Checklist",
    description: "Converts 'agle hafte' or 'next month' into actionable follow-up dates in the ASHA checklist.",
  },
];

const CONTEXTS = [
  {
    title: "Antenatal Care (ANC)",
    text: "Flags elevated BP (>= 140/90), pedal edema, bleeding, and severe anemia with one-tap WhatsApp PHC alerts.",
    icon: Stethoscope,
  },
  {
    title: "Newborn HBNC Visits",
    text: "Detects neonatal fever, poor feeding, lethargy, and low birth weight (< 2.5 kg) during home visits.",
    icon: Baby,
  },
  {
    title: "Immunization & RCH CSV",
    text: "Logs Pentavalent, OPV, BCG, and Rotavirus doses and exports clean RCH/ANMOL-ready CSV registers.",
    icon: Syringe,
  },
];

const FAQS = [
  {
    q: "How does AshaScribe work without internet or API keys?",
    a: "AshaScribe ships with a deterministic Python clinical rule-engine and public-health glossary that runs locally with zero API keys. When offline in the field, dictations queue in browser localStorage and sync automatically once connectivity returns.",
  },
  {
    q: "Which languages and voice tools are supported?",
    a: "AshaScribe supports Hinglish, Kanglish, and Marathi-English. It works natively with Wispr Flow rapid text-injection in the auto-focused dropzone and includes a built-in Web Speech API microphone fallback.",
  },
  {
    q: "How are mid-sentence mistakes or wrong fields fixed?",
    a: "Mid-sentence pivots such as '6th month, nahi 7th month' are resolved automatically during extraction. After extraction, ASHA workers can tap 'Speak a Fix' (e.g. 'BP 130 by 80 hai') to patch a single field without re-recording the visit.",
  },
  {
    q: "What triggers a High-Risk PHC Doctor alert?",
    a: "Deterministic safety-net triage rules flag BP >= 140/90 mmHg, ANC edema/bleeding/convulsions, newborn fever, poor feeding, low birth weight (< 2.5 kg), or urgent referral mentions, surfacing a red WhatsApp PHC Doctor alert button.",
  },
];

export function LandingPage({ health, totalVisits, onLaunchApp }: LandingPageProps) {
  const [activeFieldIdx, setActiveFieldIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  const activeField = CLINICAL_FIELDS[activeFieldIdx];

  return (
    <div id="top" className="min-h-screen bg-[#F8F9FA] text-slate-900">
      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F8F9FA]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white">
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              AshaScribe
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#workflow" className="transition hover:text-slate-900">
              Workflow
            </a>
            <a href="#record-schema" className="transition hover:text-slate-900">
              Clinical Record
            </a>
            <a href="#contexts" className="transition hover:text-slate-900">
              Use Cases
            </a>
            <a href="#faq" className="transition hover:text-slate-900">
              FAQs
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onLaunchApp()}
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] sm:text-sm"
          >
            <span>Open Voice Logger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200">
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
                  href="#workflow"
                  className="inline-flex items-center gap-2 border-b border-slate-900 pb-0.5 text-sm font-semibold text-slate-900 transition hover:border-[#0F766E] hover:text-[#0F766E]"
                >
                  Explore how it works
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

            {/* Right Hero Interactive Preview Card */}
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

        {/* Manifesto + 4-Step Track */}
        <section id="workflow" className="border-b border-slate-200 bg-white py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="grid gap-6 border-b border-slate-200 pb-16 lg:grid-cols-12">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-slate-500 lg:col-span-3">
                Manifesto
              </p>
              <p className="text-2xl font-medium leading-snug tracking-[-0.025em] text-slate-900 sm:text-3xl lg:col-span-9">
                Frontline ASHA workers deliver maternal and newborn care across
                millions of homes, then spend hours copying paper notes into
                English RCH portals. Voice should complete the register in seconds—with
                clinical safety built in.
              </p>
            </div>

            <div className="mt-16 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <h2 className="text-3xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-4xl">
                A clinical workflow
                <br />
                built for the field.
              </h2>
              <p className="max-w-sm text-sm text-slate-600">
                From regional speech to verified English RCH registers and PHC
                referrals in four deterministic steps.
              </p>
            </div>

            <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.num}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-[#0F766E]">
                          {step.num}
                        </span>
                        <Icon className="h-5 w-5 text-slate-700" />
                      </div>
                      <h3 className="mt-6 text-lg font-semibold text-slate-900">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {step.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Dark Contrast Section — Interactive 7-Field RCH Record Sheet */}
        <section
          id="record-schema"
          className="bg-slate-950 py-20 text-slate-100 sm:py-28"
        >
          <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-teal-400">
                Structured RCH / ANMOL Output
              </p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
                More than a transcript.
                <br />A complete clinical record.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Every spoken visit is mapped into seven standardized English
                fields—checked against deterministic maternal and newborn triage
                rules before saving.
              </p>

              <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-teal-400">
                  {activeField.idx} · {activeField.tag}
                </p>
                <p className="mt-1.5 text-base font-semibold text-white">
                  {activeField.label}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {activeField.description}
                </p>
                <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-teal-300">
                  {activeField.sample}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
                {CLINICAL_FIELDS.map((field, idx) => {
                  const active = idx === activeFieldIdx;
                  return (
                    <button
                      key={field.idx}
                      type="button"
                      onClick={() => setActiveFieldIdx(idx)}
                      onMouseEnter={() => setActiveFieldIdx(idx)}
                      className={`flex w-full items-center justify-between gap-4 border-b border-slate-800/80 px-5 py-4 text-left transition last:border-b-0 ${
                        active ? "bg-slate-800/80" : "hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`font-mono text-xs ${
                            active ? "text-teal-400" : "text-slate-500"
                          }`}
                        >
                          {field.idx}
                        </span>
                        <span className="text-sm font-semibold text-white sm:text-base">
                          {field.label}
                        </span>
                      </div>
                      <span className="hidden truncate font-mono text-xs text-slate-400 sm:inline">
                        {field.sample}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Three Contexts — Where It Matters */}
        <section id="contexts" className="border-b border-slate-200 bg-[#F8F9FA] py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-3xl font-semibold tracking-[-0.03em] text-slate-900">
                Where it matters
              </h2>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-slate-500">
                Three core frontline visit workflows
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {CONTEXTS.map((ctx) => {
                const Icon = ctx.icon;
                return (
                  <div
                    key={ctx.title}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6"
                  >
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-[#F8F9FA] text-[#0F766E]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-6 text-lg font-semibold text-slate-900">
                        {ctx.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {ctx.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Highlighted CTA Band */}
        <section className="bg-[#0F766E] py-20 text-white sm:py-24">
          <div className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-8">
            <ShieldAlert className="h-9 w-9 text-teal-200" />
            <h2 className="mt-5 text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">
              Start logging home visits by voice—online or offline.
            </h2>
            <p className="mt-4 max-w-xl text-sm text-teal-100 sm:text-base">
              No login wall. Pre-seeded RCH register and follow-up checklist
              ready to test immediately.
            </p>
            <button
              type="button"
              onClick={() => onLaunchApp()}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-[#0F766E] shadow-sm transition hover:bg-teal-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Open Voice Logger</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="bg-white py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-3xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-4xl">
                Questions,
                <br />
                answered.
              </h2>
            </div>

            <div className="border-t border-slate-900 lg:col-span-7">
              {FAQS.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={item.q} className="border-b border-slate-200">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? -1 : idx)}
                      aria-expanded={open}
                      className="flex w-full items-start justify-between gap-4 py-5 text-left"
                    >
                      <span className="text-base font-semibold text-slate-900 sm:text-lg">
                        {item.q}
                      </span>
                      <Plus
                        className={`mt-1 h-5 w-5 shrink-0 text-slate-600 transition-transform ${
                          open ? "rotate-45" : ""
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-slate-600">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Footer */}
      <footer className="bg-slate-950 pt-16 text-slate-200">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-col justify-between gap-8 border-b border-slate-800 pb-12 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-2 text-teal-400">
                <Stethoscope className="h-5 w-5" />
                <span className="font-mono text-xs uppercase tracking-wider">
                  AshaScribe
                </span>
              </div>
              <p className="mt-3 max-w-sm text-2xl font-medium tracking-tight text-white">
                Voice-first RCH registers for frontline health workers.
              </p>
            </div>

            <div className="flex flex-wrap gap-6 text-sm text-slate-400">
              <a href="#workflow" className="hover:text-white">
                Workflow
              </a>
              <a href="#record-schema" className="hover:text-white">
                Clinical Record
              </a>
              <a href="#faq" className="hover:text-white">
                FAQs
              </a>
              <button
                type="button"
                onClick={() => onLaunchApp()}
                className="font-semibold text-teal-400 hover:text-teal-300"
              >
                Open App →
              </button>
            </div>
          </div>

          <div className="overflow-hidden py-6">
            <p className="select-none text-center text-[clamp(3.25rem,14vw,9.5rem)] font-bold leading-none tracking-[-0.05em] text-white/10">
              AshaScribe
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 py-5 font-mono text-xs text-slate-500">
            <span>AshaScribe · Public Health Utility</span>
            <a href="#top" className="hover:text-white">
              Back to top
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
