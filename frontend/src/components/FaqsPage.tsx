import { useState } from "react";
import { ArrowRight, Plus } from "lucide-react";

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
    <section className="bg-white py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#0F766E]">
            Frequently Asked Questions
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-5xl">
            Questions,
            <br />
            answered.
          </h1>
          <p className="mt-4 text-sm text-slate-600 sm:text-base">
            Details on offline queuing, zero-key rule-engine parsing, voice
            fixes, and high-risk maternal/newborn triage.
          </p>

          <button
            type="button"
            onClick={onLaunchApp}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#115E59]"
          >
            <span>Open Voice Logger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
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
  );
}
