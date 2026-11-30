import { useState } from "react";
import { ArrowRight, Mic } from "lucide-react";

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
    <div className="mx-auto max-w-[1120px] px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#6D28D9]">
            Structured RCH / ANMOL Output
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-[-0.03em] text-[#191a23] sm:text-4xl">
            Seven standardized fields from one spoken note
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Click or hover any row to inspect how spoken regional phrases map
            into clean English RCH register columns.
          </p>

          <div className="stu-card-purple mt-7 rounded-[20px] p-5">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
              {activeField.idx} · {activeField.tag}
            </p>
            <h2 className="mt-1.5 text-lg font-bold text-[#191a23]">
              {activeField.label}
            </h2>
            <p className="mt-1.5 text-sm text-slate-700">
              {activeField.description}
            </p>
            <p className="mt-4 rounded-xl border border-[#191a23]/20 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#6D28D9]">
              {activeField.sample}
            </p>
          </div>

          <button
            type="button"
            onClick={onLaunchApp}
            className="stu-btn-primary mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold"
          >
            <Mic className="h-4 w-4" />
            <span>Open Live Record Logger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="lg:col-span-7">
          <div className="stu-card overflow-hidden rounded-[22px]">
            {CLINICAL_FIELDS.map((field, idx) => {
              const active = idx === activeFieldIdx;
              return (
                <button
                  key={field.idx}
                  type="button"
                  onClick={() => setActiveFieldIdx(idx)}
                  onMouseEnter={() => setActiveFieldIdx(idx)}
                  className={`flex w-full items-center justify-between gap-4 border-b border-[#191a23]/15 px-5 py-4 text-left transition last:border-b-0 ${
                    active ? "bg-[#F6F2FF]" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold ${
                        active
                          ? "border-[#191a23] bg-[#6D28D9] text-white"
                          : "border-slate-300 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {field.idx}
                    </span>
                    <span className="text-sm font-bold text-[#191a23] sm:text-base">
                      {field.label}
                    </span>
                  </div>
                  <span className="hidden truncate font-mono text-xs text-slate-500 sm:inline">
                    {field.sample}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
