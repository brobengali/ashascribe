import {
  Activity,
  ArrowRight,
  Baby,
  ClipboardCheck,
  Mic,
  Stethoscope,
  Syringe,
  WifiOff,
} from "lucide-react";

interface WorkflowPageProps {
  onLaunchApp: () => void;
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

export function WorkflowPage({ onLaunchApp }: WorkflowPageProps) {
  return (
    <>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#0F766E]">
            Field Workflow &amp; Manifesto
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-[-0.03em] text-slate-900 sm:text-5xl">
            A clinical workflow built for rural home visits.
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-slate-600">
            Frontline ASHA workers deliver maternal and newborn care across
            millions of homes, then spend hours copying paper notes into English
            RCH portals. Voice should complete the register in seconds—with
            clinical safety built in.
          </p>

          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.num}
                  className="rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#0F766E]">
                      {step.num}
                    </span>
                    <Icon className="h-5 w-5 text-slate-700" />
                  </div>
                  <h2 className="mt-6 text-lg font-semibold text-slate-900">
                    {step.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {step.text}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="bg-[#F8F9FA] py-16 sm:py-24">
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
                  className="rounded-2xl border border-slate-200 bg-white p-6"
                >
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
              );
            })}
          </div>

          <div className="mt-12">
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#115E59]"
            >
              <span>Try Voice Logger Now</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
