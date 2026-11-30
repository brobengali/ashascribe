import { useState } from "react";
import { ArrowRight, Mic, Plus } from "lucide-react";

interface FaqsPageProps {
  onLaunchApp: () => void;
}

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
  {
    q: "How does CSV export format data for RCH / ANMOL?",
    a: "Clicking Export CSV in the Register tab downloads a formula-sanitized CSV with standardized English columns: Visit Date, Beneficiary Name, Visit Type, Gestation/Age, Vitals & Symptoms, Interventions, Risk Flag, Risk Reason, Next Follow-up, and Raw Transcript.",
  },
];

export function FaqsPage({ onLaunchApp }: FaqsPageProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  return (
    <div className="mx-auto max-w-[780px] px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <header className="text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
          Questions people ask
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#191a23] sm:text-5xl">
          Frequently asked questions
        </h1>
      </header>

      <div className="mt-10 space-y-3">
        {FAQS.map((item, idx) => {
          const open = openFaqIdx === idx;
          return (
            <div key={item.q} className="stu-card overflow-hidden rounded-2xl">
              <button
                type="button"
                onClick={() => setOpenFaqIdx(open ? -1 : idx)}
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-base font-bold text-[#191a23] sm:text-lg">
                  {item.q}
                </span>
                <Plus
                  className={`h-5 w-5 shrink-0 text-[#0F766E] transition-transform ${
                    open ? "rotate-45" : ""
                  }`}
                />
              </button>
              {open && (
                <p className="border-t border-slate-100 bg-[#f7f8fa] px-5 py-4 text-sm leading-relaxed text-slate-700">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex justify-center">
        <button
          type="button"
          onClick={onLaunchApp}
          className="stu-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold"
        >
          <Mic className="h-4 w-4" />
          <span>Try Voice Logger</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
