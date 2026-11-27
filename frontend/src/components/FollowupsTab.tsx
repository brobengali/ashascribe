import { useMemo } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  MessageCircle,
  Square,
} from "lucide-react";
import { buildWhatsAppReferralUrl } from "../api";
import { VisitRecord } from "../types";

interface FollowupsTabProps {
  visits: VisitRecord[];
  onToggleFollowup: (visitId: number, completed: boolean) => Promise<void>;
}

function getLocalIsoToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function FollowupsTab({ visits, onToggleFollowup }: FollowupsTabProps) {
  const { overdueOrToday, upcoming7Days, later } = useMemo(() => {
    const todayIso = getLocalIsoToday();
    const sevenDaysIso = addDaysIso(todayIso, 7);

    const groups = {
      overdueOrToday: [] as VisitRecord[],
      upcoming7Days: [] as VisitRecord[],
      later: [] as VisitRecord[],
    };

    const sorted = [...visits].sort((a, b) =>
      (a.next_followup_date || "9999-12-31").localeCompare(
        b.next_followup_date || "9999-12-31"
      )
    );

    for (const v of sorted) {
      const fDate = v.next_followup_date || todayIso;
      if (fDate <= todayIso) {
        groups.overdueOrToday.push(v);
      } else if (fDate <= sevenDaysIso) {
        groups.upcoming7Days.push(v);
      } else {
        groups.later.push(v);
      }
    }
    return groups;
  }, [visits]);

  const pendingCount = visits.filter((v) => !v.followup_completed).length;

  const renderGroup = (
    title: string,
    accentClass: string,
    items: VisitRecord[],
    emptyLabel: string
  ) => (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className={`text-xs font-bold uppercase tracking-wider ${accentClass}`}>
          {title}
        </h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400">{emptyLabel}</p>
      ) : (
        <div className="space-y-2">
          {items.map((v) => {
            const isHighRisk = v.risk_level === "HIGH_RISK";
            return (
              <div
                key={v.id}
                className={`flex items-start gap-3 rounded-lg border p-3 transition ${
                  v.followup_completed
                    ? "border-slate-200 bg-slate-50 opacity-70"
                    : isHighRisk
                    ? "border-red-200 bg-red-50/40"
                    : "border-slate-200 bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void onToggleFollowup(v.id, !v.followup_completed)}
                  className="mt-0.5 shrink-0 text-[#0F766E] hover:opacity-80"
                  aria-label={
                    v.followup_completed ? "Mark follow-up pending" : "Mark follow-up completed"
                  }
                >
                  {v.followup_completed ? (
                    <CheckSquare className="h-5 w-5 text-emerald-700" />
                  ) : (
                    <Square className="h-5 w-5 text-slate-400" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p
                      className={`text-sm font-bold ${
                        v.followup_completed
                          ? "text-slate-500 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {v.patient_name}
                    </p>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {v.next_followup_date || "Today"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {v.visit_type}
                    {v.gestation_or_age ? ` (${v.gestation_or_age})` : ""} —{" "}
                    {v.interventions_given || v.vitals_and_symptoms}
                  </p>

                  {isHighRisk && !v.followup_completed && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                        <AlertTriangle className="h-3 w-3" />
                        HIGH RISK
                      </span>
                      <a
                        href={buildWhatsAppReferralUrl(v)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 underline hover:text-red-800"
                      >
                        <MessageCircle className="h-3 w-3" />
                        WhatsApp PHC Doctor
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-[#0F766E]" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              ASHA Follow-up Checklist
            </h2>
            <p className="text-xs text-slate-500">
              {pendingCount} pending home visits / PHC referrals
            </p>
          </div>
        </div>
      </div>

      {renderGroup(
        "Overdue / Today",
        "text-red-700",
        overdueOrToday,
        "No follow-ups due today or overdue."
      )}
      {renderGroup(
        "Upcoming 7 Days",
        "text-amber-700",
        upcoming7Days,
        "No follow-ups scheduled in the next 7 days."
      )}
      {renderGroup("Later", "text-[#0F766E]", later, "No later follow-ups scheduled.")}
    </div>
  );
}
