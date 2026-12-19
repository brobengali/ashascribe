import {
  ArrowLeft,
  CloudOff,
  Cpu,
  Globe,
  RefreshCw,
  Smartphone,
  Sparkles,
  Stethoscope,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AppRole, HealthStatus, Language } from "../types";

interface TopBarProps {
  role: AppRole;
  onRoleChange: (role: AppRole) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
  onBackToFrontPage?: () => void;
  onOpenPatientReceiver?: () => void;
  isOffline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  pendingSyncCount: number;
  isSyncing: boolean;
  health: HealthStatus | null;
}

const LANGUAGES: Language[] = ["Hinglish", "Kanglish", "Marathi-English"];

export function TopBar({
  role,
  onRoleChange,
  language,
  onLanguageChange,
  selectedModel,
  onModelChange,
  onBackToFrontPage,
  onOpenPatientReceiver,
  isOffline,
  simulatedOffline,
  onToggleSimulatedOffline,
  pendingSyncCount,
  isSyncing,
  health,
}: TopBarProps) {
  const isRuleEngine = !health || health.mode === "rule_engine";
  const models = health?.available_models ?? [];

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {onBackToFrontPage && (
              <button
                type="button"
                onClick={onBackToFrontPage}
                title="Back to overview"
                aria-label="Back to front page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-sm ${
                role === "rx" ? "bg-[#0F766E]" : "bg-[#6D28D9]"
              }`}
            >
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 leading-tight">
                AshaScribe
              </h1>
              <p
                className={`text-[11px] font-bold leading-tight ${
                  role === "rx" ? "text-[#0F766E]" : "text-[#6D28D9]"
                }`}
              >
                {role === "rx"
                  ? "DOCTOR / NURSE SIDE · Voice Rx"
                  : "ASHA FIELD SIDE · RCH Register"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex items-center">
              <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label="Spoken language"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as Language)}
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-7 pr-2 text-xs font-semibold text-slate-800 shadow-sm focus:border-[#6D28D9] focus:outline-none focus:ring-1 focus:ring-[#6D28D9]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onToggleSimulatedOffline}
              title="Toggle offline queue simulation"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                simulatedOffline
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {simulatedOffline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-700" />
                  <span>Go Online</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Simulate Offline</span>
                  <span className="sm:hidden">Offline</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Role Switcher: ASHA Field Mode | Doctor / Nurse Rx Mode */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Clinical mode"
            className="inline-flex flex-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === "asha"}
              onClick={() => onRoleChange("asha")}
              className={`flex-1 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                role === "asha"
                  ? "bg-white text-[#6D28D9] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ASHA Field Mode
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === "rx"}
              onClick={() => onRoleChange("rx")}
              className={`flex-1 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                role === "rx"
                  ? "bg-[#0F766E] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Doctor / Nurse Side
            </button>
          </div>

          {onOpenPatientReceiver && (
            <button
              type="button"
              onClick={onOpenPatientReceiver}
              title="Switch to Patient Mobile Rx Receiver (/rx)"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Patient Side</span>
            </button>
          )}
        </div>

        {/* Status Bar: Connection + Pending Sync + Parser Mode */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {isOffline ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                Offline Sync Queue
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                <Wifi className="h-3 w-3 text-emerald-600" />
                Online
              </span>
            )}

            {pendingSyncCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                {isSyncing && <RefreshCw className="h-3 w-3 animate-spin" />}
                Pending Sync ({pendingSyncCount})
              </span>
            )}
          </div>

          {isRuleEngine ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
              <Cpu className="h-3 w-3 text-[#6D28D9]" />
              Offline Clinical Rule-Engine Active — GEMINI_API_KEY not set
            </span>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-medium text-[#6D28D9]">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>AI Mode</span>
              {models.length > 0 && (
                <select
                  aria-label="Gemini Flash model"
                  value={selectedModel || health?.active_model || models[0]}
                  onChange={(e) => onModelChange(e.target.value)}
                  className="bg-transparent text-[11px] font-bold text-[#6D28D9] focus:outline-none"
                >
                  {models.map((m) => (
                    <option key={m} value={m} className="text-slate-900">
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
