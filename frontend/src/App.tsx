import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, ClipboardList, Mic } from "lucide-react";
import {
  createVisit,
  deleteVisit,
  extractRx,
  extractVisit,
  fetchHealth,
  fetchVisits,
  patchVisitField,
  sendRxToPatient,
  toggleFollowup,
} from "./api";
import { ClinicalRecordPage } from "./components/ClinicalRecordPage";
import { FaqsPage } from "./components/FaqsPage";
import { FollowupsTab } from "./components/FollowupsTab";
import { HomePage } from "./components/HomePage";
import { PatientRxPage } from "./components/PatientRxPage";
import { RecordTab } from "./components/RecordTab";
import { RegisterTab } from "./components/RegisterTab";
import { RxTab } from "./components/RxTab";
import { SiteLayout } from "./components/SiteLayout";
import { TopBar } from "./components/TopBar";
import { WorkflowPage } from "./components/WorkflowPage";
import {
  AppRole,
  DemoSample,
  ExtractedRx,
  ExtractedVisit,
  HealthStatus,
  Language,
  QueuedSyncItem,
  RxRecord,
  TabKey,
  VisitRecord,
} from "./types";

const OFFLINE_QUEUE_KEY = "ashascribe_offline_queue";

function normalizePath(raw: string): string {
  const clean = raw.replace(/\/+$/, "") || "/";
  return clean;
}

function tabFromPath(path: string): TabKey {
  if (path === "/app/register") return "register";
  if (path === "/app/followups") return "followups";
  return "record";
}

function isAppRoute(path: string): boolean {
  return path === "/app" || path.startsWith("/app/");
}

function isPatientRxRoute(path: string): boolean {
  return path === "/rx" || path.startsWith("/rx/");
}

function rxTokenFromPath(path: string): string | undefined {
  if (!path.startsWith("/rx/")) return undefined;
  const tok = path.slice(4).trim();
  return tok || undefined;
}

function loadQueue(): QueuedSyncItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveQueue(items: QueuedSyncItem[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-browsing storage restrictions
  }
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [pendingDemo, setPendingDemo] = useState<DemoSample | null>(null);
  const [language, setLanguage] = useState<Language>("Hinglish");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [visits, setVisits] = useState<VisitRecord[]>([]);

  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedSyncItem[]>(() => loadQueue());
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: "success" | "warn" | "error";
  } | null>(null);

  const isOffline = !browserOnline || simulatedOffline;
  const activeTab: TabKey = tabFromPath(pathname);
  const activeRole: AppRole = pathname === "/app/rx" ? "rx" : "asha";

  const navigate = useCallback((targetPath: string) => {
    const next = normalizePath(targetPath);
    if (window.location.pathname !== next) {
      window.history.pushState({}, "", next);
    }
    setPathname(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const showToast = useCallback(
    (message: string, tone: "success" | "warn" | "error" = "success") => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshBackendData = useCallback(async () => {
    try {
      const [h, v] = await Promise.all([fetchHealth(), fetchVisits()]);
      setHealth(h);
      if (h.active_model) {
        setSelectedModel((prev) => prev || h.active_model || "");
      }
      setVisits(v);
    } catch {
      // Backend might be unreachable temporarily
    }
  }, []);

  useEffect(() => {
    void refreshBackendData();
  }, [refreshBackendData]);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const flushOfflineQueue = useCallback(async () => {
    const current = loadQueue();
    if (current.length === 0 || isOffline || isSyncing) return;

    setIsSyncing(true);
    const remaining: QueuedSyncItem[] = [];
    let syncedCount = 0;

    for (const item of current) {
      try {
        if (item.kind === "visit" && item.visitPayload) {
          await createVisit(item.visitPayload);
          syncedCount += 1;
        } else {
          const extracted = await extractVisit(
            item.transcript,
            item.language,
            selectedModel || undefined
          );
          await createVisit({
            patient_name: extracted.patient_name || "Unnamed Beneficiary",
            visit_type: extracted.visit_type,
            gestation_or_age: extracted.gestation_or_age,
            vitals_and_symptoms: extracted.vitals_and_symptoms,
            interventions_given: extracted.interventions_given,
            risk_level: extracted.risk_level,
            risk_reason: extracted.risk_reason,
            next_followup_date: extracted.next_followup_date,
            raw_transcript: extracted.raw_transcript,
            language: extracted.language,
          });
          syncedCount += 1;
        }
      } catch {
        remaining.push(item);
      }
    }

    saveQueue(remaining);
    setOfflineQueue(remaining);
    setIsSyncing(false);

    if (syncedCount > 0) {
      await refreshBackendData();
      showToast(`Synced ${syncedCount} queued offline visit(s) to Register.`, "success");
    }
  }, [isOffline, isSyncing, refreshBackendData, selectedModel, showToast]);

  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0) {
      void flushOfflineQueue();
    }
  }, [isOffline, offlineQueue.length, flushOfflineQueue]);

  const handleQueueOfflineTranscript = (transcript: string, lang: Language) => {
    const nextItem: QueuedSyncItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: "transcript",
      transcript,
      language: lang,
      queuedAt: new Date().toISOString(),
    };
    const next = [...offlineQueue, nextItem];
    saveQueue(next);
    setOfflineQueue(next);
    showToast(
      `Saved to Offline Queue (${next.length} pending). Will sync automatically when online.`,
      "warn"
    );
  };

  const handleExtract = async (
    transcript: string,
    lang: Language
  ): Promise<ExtractedVisit | null> => {
    try {
      return await extractVisit(transcript, lang, selectedModel || undefined);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to extract visit.",
        "error"
      );
      return null;
    }
  };

  const handlePatchField = async (
    current: ExtractedVisit,
    correction: string,
    lang: Language
  ) => {
    try {
      const res = await patchVisitField(
        current,
        correction,
        lang,
        selectedModel || undefined
      );
      const updated: ExtractedVisit = {
        ...current,
        ...(res.updated_record as Partial<ExtractedVisit>),
        missing_fields: res.missing_fields,
        missing_field_prompt: res.missing_field_prompt,
        regional_confirmation_reply: res.regional_confirmation_reply,
        parser_mode: res.parser_mode,
        model_used: res.model_used,
      };
      showToast(
        res.patched_fields.length
          ? `Updated: ${res.patched_fields.join(", ")}`
          : "Record updated.",
        "success"
      );
      return { updated, patchedFields: res.patched_fields };
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to apply correction.",
        "error"
      );
      return null;
    }
  };

  const handleSaveVisit = async (record: ExtractedVisit): Promise<boolean> => {
    const visitPayload = {
      patient_name: record.patient_name.trim() || "Unnamed Beneficiary",
      visit_type: record.visit_type,
      gestation_or_age: record.gestation_or_age,
      vitals_and_symptoms: record.vitals_and_symptoms,
      interventions_given: record.interventions_given,
      risk_level: record.risk_level,
      risk_reason: record.risk_reason,
      next_followup_date: record.next_followup_date,
      raw_transcript: record.raw_transcript,
      language: record.language,
    };

    if (isOffline) {
      const nextItem: QueuedSyncItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: "visit",
        transcript: record.raw_transcript,
        language: record.language,
        visitPayload,
        queuedAt: new Date().toISOString(),
      };
      const next = [...offlineQueue, nextItem];
      saveQueue(next);
      setOfflineQueue(next);
      showToast(`Visit queued offline (${next.length} pending sync).`, "warn");
      return true;
    }

    try {
      const saved = await createVisit(visitPayload);
      setVisits((prev) => [saved, ...prev]);
      showToast(`Saved visit for ${saved.patient_name} to Register.`, "success");
      return true;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save visit.",
        "error"
      );
      return false;
    }
  };

  const handleToggleFollowup = async (visitId: number, completed: boolean) => {
    try {
      const updated = await toggleFollowup(visitId, completed);
      setVisits((prev) => prev.map((v) => (v.id === visitId ? updated : v)));
    } catch {
      showToast("Could not update follow-up status.", "error");
    }
  };

  const handleDeleteVisit = async (visitId: number) => {
    try {
      await deleteVisit(visitId);
      setVisits((prev) => prev.filter((v) => v.id !== visitId));
      showToast("Visit removed from Register.", "success");
    } catch {
      showToast("Failed to delete visit.", "error");
    }
  };

  const handleLaunchApp = (sample?: DemoSample) => {
    if (sample) {
      setLanguage(sample.language);
      setPendingDemo(sample);
    }
    navigate("/app/record");
  };

  const handleExtractRx = async (
    transcript: string,
    lang: Language
  ): Promise<ExtractedRx | null> => {
    try {
      return await extractRx(transcript, lang, selectedModel || undefined);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to structure prescription.",
        "error"
      );
      return null;
    }
  };

  const handleSendRx = async (
    rxPayload: Omit<ExtractedRx, "parser_mode" | "model_used"> & { pin?: string }
  ): Promise<RxRecord | null> => {
    try {
      const saved = await sendRxToPatient(rxPayload);
      showToast(`Prescription ready on PIN ${saved.pin} & QR link!`, "success");
      return saved;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to publish prescription.",
        "error"
      );
      return null;
    }
  };

  const pendingFollowups = visits.filter((v) => !v.followup_completed).length;

  if (isPatientRxRoute(pathname)) {
    return (
      <PatientRxPage
        token={rxTokenFromPath(pathname)}
        onNavigateHome={() => navigate("/")}
        onSwitchToDoctor={() => navigate("/app/rx")}
      />
    );
  }

  if (!isAppRoute(pathname)) {
    const publicPath =
      pathname === "/workflow" ||
      pathname === "/clinical-record" ||
      pathname === "/faqs"
        ? pathname
        : "/";

    return (
      <SiteLayout currentPath={publicPath} onNavigate={navigate}>
        {publicPath === "/workflow" && (
          <WorkflowPage onLaunchApp={() => handleLaunchApp()} />
        )}
        {publicPath === "/clinical-record" && (
          <ClinicalRecordPage onLaunchApp={() => handleLaunchApp()} />
        )}
        {publicPath === "/faqs" && (
          <FaqsPage onLaunchApp={() => handleLaunchApp()} />
        )}
        {publicPath === "/" && (
          <HomePage
            totalVisits={visits.length}
            onNavigate={navigate}
            onLaunchApp={handleLaunchApp}
          />
        )}
      </SiteLayout>
    );
  }

  return (
    <div className="stu-canvas min-h-screen text-[#191a23] sm:py-4">
      <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-[#f7f6fa] sm:min-h-[calc(100vh-2rem)] sm:overflow-hidden sm:rounded-2xl sm:border-[1.5px] sm:border-[#191a23] sm:shadow-[4px_4px_0_#191a23]">
        <TopBar
          role={activeRole}
          onRoleChange={(nextRole) =>
            navigate(nextRole === "rx" ? "/app/rx" : "/app/record")
          }
          language={language}
          onLanguageChange={setLanguage}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
          onBackToFrontPage={() => navigate("/")}
          onOpenPatientReceiver={() => navigate("/rx")}
          isOffline={isOffline}
          simulatedOffline={simulatedOffline}
          onToggleSimulatedOffline={() => setSimulatedOffline((v) => !v)}
          pendingSyncCount={offlineQueue.length}
          isSyncing={isSyncing}
          health={health}
        />

        {toast && (
          <div className="px-4 pt-3">
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-semibold shadow-sm ${
                toast.tone === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : toast.tone === "warn"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {toast.message}
            </div>
          </div>
        )}

        <main className="flex-1 px-4 pb-24 pt-4">
          {activeRole === "rx" ? (
            <RxTab
              language={language}
              onLanguageChange={setLanguage}
              isOffline={isOffline}
              onExtractRx={handleExtractRx}
              onSendRx={handleSendRx}
            />
          ) : (
            <>
              {activeTab === "record" && (
                <RecordTab
                  language={language}
                  onLanguageChange={setLanguage}
                  initialSample={pendingDemo}
                  onInitialSampleConsumed={() => setPendingDemo(null)}
                  isOffline={isOffline}
                  onExtract={handleExtract}
                  onPatchField={handlePatchField}
                  onSaveVisit={handleSaveVisit}
                  onQueueOfflineTranscript={handleQueueOfflineTranscript}
                />
              )}

              {activeTab === "register" && (
                <RegisterTab visits={visits} onDeleteVisit={handleDeleteVisit} />
              )}

              {activeTab === "followups" && (
                <FollowupsTab
                  visits={visits}
                  onToggleFollowup={handleToggleFollowup}
                />
              )}
            </>
          )}
        </main>

        {/* Bottom 3-Tab Navigation (ASHA Field Mode) */}
        {activeRole === "asha" && (
        <nav className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
          <div className="grid grid-cols-3">
            <button
              type="button"
              onClick={() => navigate("/app/record")}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition ${
                activeTab === "record"
                  ? "border-t-2 border-t-[#6D28D9] text-[#6D28D9]"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Mic className="h-5 w-5" />
              <span>Record</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/app/register")}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition ${
                activeTab === "register"
                  ? "border-t-2 border-t-[#6D28D9] text-[#6D28D9]"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <div className="relative">
                <ClipboardList className="h-5 w-5" />
                {visits.length > 0 && (
                  <span className="absolute -right-3 -top-1 rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-800">
                    {visits.length}
                  </span>
                )}
              </div>
              <span>Register</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/app/followups")}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition ${
                activeTab === "followups"
                  ? "border-t-2 border-t-[#6D28D9] text-[#6D28D9]"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <div className="relative">
                <CalendarCheck className="h-5 w-5" />
                {pendingFollowups > 0 && (
                  <span className="absolute -right-3 -top-1 rounded-full bg-amber-100 px-1.5 text-[10px] font-bold text-amber-900">
                    {pendingFollowups}
                  </span>
                )}
              </div>
              <span>Follow-ups</span>
            </button>
          </div>
        </nav>
        )}
      </div>
    </div>
  );
}
