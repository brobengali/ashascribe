import { useState } from "react";
import { ArrowRight } from "lucide-react";

interface ClinicalRecordPageProps {
  onLaunchApp: () => void;
}

const CLINICAL_FIELDS = [
  {
    idx: "01",
    label: "Beneficiary Name",
    tag: "Identity",
    sample: "Sunita Devi · Baby of Lakshmi",
    description:
      "Extracted directly from natural speech, including regional relation phrases like 'avara magu'.",
  },
  {
    idx: "02",
    label: "Visit Type",
    tag: "RCH Category",
    sample: "ANC · Newborn · Immunization",
    description:
      "Automatically classified into Antenatal Care, HBNC Newborn, Immunization, or General checkup.",
  },
  {
    idx: "03",
    label: "Gestation / Age",
    tag: "Timeline",
    sample: "7th month · 12 days old",
    description:
      "Normalizes pregnancy months, newborn days, and infant weeks with self-correction handling.",
  },
  {
    idx: "04",
    label: "Vitals & Symptoms",
    tag: "Clinical",
    sample: "BP 140/90 mmHg, Fever, Poor feeding",
    description:
      "Standardizes blood pressure readings, birth weights, fever, edema, and feeding observations.",
  },
  {
    idx: "05",
    label: "Interventions Given",
    tag: "Action",
    sample: "IFA tablets given; Pentavalent-1; PHC referral",
    description:
      "Captures iron/folic acid supplementation, vaccines administered, ORS, and referrals.",
  },
  {
    idx: "06",
    label: "Risk Triage",
    tag: "Safety Net",
    sample: "HIGH_RISK — BP >= 140/90 threshold",
    description:
      "Deterministic clinical rules flag maternal hypertension and newborn danger signs in every mode.",
  },
  {
    idx: "07",
    label: "Next Follow-up",
    tag: "Schedule",
    sample: "ISO date + Overdue / 7-Day Checklist",
    description:
      "Converts 'agle hafte' or 'next month' into actionable follow-up dates in the ASHA checklist.",
  },
];

export function ClinicalRecordPage({ onLaunchApp }: ClinicalRecordPageProps) {
  const [activeFieldIdx, setActiveFieldIdx] = useState(0);
  const activeField = CLINICAL_FIELDS[activeFieldIdx];

  return (
    <section className="bg-slate-950 py-16 text-slate-100 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-teal-400">
            Structured RCH / ANMOL Output
          </p>
          <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-5xl">
            More than a transcript.
            <br />A complete clinical record.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
            Every spoken visit is mapped into seven standardized English
            fields—checked against deterministic maternal and newborn triage
            rules before saving.
          </p>

          <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-teal-400">
              {activeField.idx} · {activeField.tag}
            </p>
            <p className="mt-1.5 text-lg font-semibold text-white">
              {activeField.label}
            </p>
            <p className="mt-1.5 text-sm text-slate-300">
              {activeField.description}
            </p>
            <p className="mt-4 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-teal-300">
              {activeField.sample}
            </p>
          </div>

          <button
            type="button"
            onClick={onLaunchApp}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-500"
          >
            <span>Open Live Record Logger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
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
  );
}
