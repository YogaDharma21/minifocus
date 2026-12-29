"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FocusTimer } from "@/components/modules/FocusTimer";
import { TasksPage } from "@/components/modules/TasksPage";
import { StatsJournal } from "@/components/modules/StatsJournal";
import { SettingsPage } from "@/components/modules/SettingsPage";
import { useAppStore, type WebViewType } from "@/lib/store";
import { useTimerEngine } from "@/lib/hooks";

const emptySubscribe = () => () => {};

const NAV_ITEMS: { id: WebViewType; label: string }[] = [
  { id: "focus", label: "Focus" },
  { id: "tasks", label: "Tasks" },
  { id: "stats", label: "Stats" },
  { id: "settings", label: "Settings" },
];

export default function Page() {
  useTimerEngine();

  const currentView = useAppStore((s) => s.currentView);
  const setView = useAppStore((s) => s.setView);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  if (!mounted) {
    return <div className="web-shell" />;
  }

  return (
    <main className="web-shell">
      <nav className="web-nav" aria-label="Web navigation">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="nav-link"
            aria-current={currentView === item.id ? "page" : undefined}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {currentView === "focus" && <FocusTimer onToast={showToast} />}
      {currentView === "tasks" && <TasksPage />}
      {currentView === "stats" && <StatsJournal />}
      {currentView === "settings" && <SettingsPage onToast={showToast} />}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  );
}
