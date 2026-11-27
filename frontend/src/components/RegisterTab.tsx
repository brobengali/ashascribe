import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  MessageCircle,
  Trash2,
} from "lucide-react";
import { buildWhatsAppReferralUrl, getCsvExportUrl } from "../api";
import { VisitRecord } from "../types";

interface RegisterTabProps {
  visits: VisitRecord[];
  onDeleteVisit: (id: number) => Promise<void>;
}

type FilterMode = "ALL" | "HIGH_RISK" | "ANC" | "Newborn" | "Immunization";

const FILTERS: { key: FilterMode; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "HIGH_RISK", label: "High Risk Only" },
  { key: "ANC", label: "ANC" },
  { key: "Newborn", label: "Newborn" },
  { key: "Immunization", label: "Immunization" },
];

export function RegisterTab({ visits, onDeleteVisit }: RegisterTabProps) {
  const [filter, setFilter] = useState<FilterMode>("ALL");

  const filtered = useMemo(() => {
    return visits.filter((v) => {
      if (filter === "ALL") return true;
      if (filter === "HIGH_RISK") return v.risk_level === "HIGH_RISK";
      return v.visit_type === filter;
    });
  }, [visits, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            RCH / ANMOL Visit Register
          </h2>
          <p className="text-xs text-slate-500">
            {filtered.length} of {visits.length} recorded visits
          </p>
        </div>

        <a
          href={getCsvExportUrl()}
          download="ashascribe_rch_register.csv"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#115E59]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </a>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-[#0F766E] bg-[#0F766E] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Register List / Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          No visits match the selected filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((visit) => {
            const isHighRisk = visit.risk_level === "HIGH_RISK";
            return (
              <article
                key={visit.id}
                className={`rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm ${
                  isHighRisk ? "border-l-4 border-l-red-600" : "border-l-4 border-l-emerald-600"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {visit.patient_name}
                      </h3>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {visit.visit_type}
                        {visit.gestation_or_age ? ` · ${visit.gestation_or_age}` : ""}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Visit: {visit.visit_date} · Follow-up:{" "}
                      <span className="font-semibold text-slate-700">
                        {visit.next_followup_date || "—"}
                      </span>
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      isHighRisk
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {isHighRisk ? (
                      <AlertTriangle className="h-3 w-3 text-red-600" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    )}
                    {isHighRisk ? "HIGH RISK" : "ROUTINE"}
                  </span>
                </div>

                <dl className="mt-2.5 space-y-1 text-xs text-slate-700">
                  <div>
                    <dt className="inline font-semibold text-slate-900">Vitals: </dt>
                    <dd className="inline">{visit.vitals_and_symptoms || "—"}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-slate-900">Interventions: </dt>
                    <dd className="inline">{visit.interventions_given || "—"}</dd>
                  </div>
                  {visit.risk_reason && (
                    <div>
                      <dt className="inline font-semibold text-slate-900">Triage Note: </dt>
                      <dd className={isHighRisk ? "inline font-medium text-red-700" : "inline"}>
                        {visit.risk_reason}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  {isHighRisk ? (
                    <a
                      href={buildWhatsAppReferralUrl(visit)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Alert PHC Doctor (WhatsApp)</span>
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Source: {visit.language}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void onDeleteVisit(visit.id)}
                    title="Delete record"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
