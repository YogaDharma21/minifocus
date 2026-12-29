import React, { useCallback, useEffect, useRef, useState } from "react";
import { TitleBar } from "./components/layout/TitleBar";
import { SidebarNav } from "./components/layout/SidebarNav";
import { FocusTimer } from "./components/modules/FocusTimer";
import { TasksPage } from "./components/modules/TasksPage";
import { StatsJournal } from "./components/modules/StatsJournal";
import { ShieldPage } from "./components/modules/ShieldPage";
import { SettingsPage } from "./components/modules/SettingsPage";
import { ShieldBlockOverlay } from "./components/modules/ShieldBlockOverlay";
import { MiniTimerCapsule } from "./components/layout/MiniTimerCapsule";
import { GlobalTimerEngine } from "./components/layout/GlobalTimerEngine";
import { useDesktopStore } from "./lib/store";
import { electron } from "./lib/electron";
import type { ShieldViolation } from "./lib/shield";

const SHIELD_SNOOZE_MS = 10 * 60 * 1000;

export const App: React.FC = () => {
  const currentView = useDesktopStore((state) => state.currentView);
  const isActive = useDesktopStore((state) => state.isActive);
  const shield = useDesktopStore((state) => state.shield);
  const timerState = useDesktopStore((state) => state.timerState);
  const shieldViolations = useDesktopStore((state) => state.shieldViolations);
  const isMiniMode = useDesktopStore((state) => state.isMiniMode);
  const elapsedMinutes = useDesktopStore((state) =>
    Math.floor(
      (state.timerState === "BREAK" ? state.timeLeft : state.flowTimeElapsed) / 60,
    ),
  );

  const shieldSnoozedUntil = useRef(new Map<string, number>());
  const toastTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const snoozeShieldKeys = (keys: string[]) => {
    const now = Date.now();
    for (const key of keys) {
      shieldSnoozedUntil.current.set(key, now + SHIELD_SNOOZE_MS);
    }
  };

  useEffect(() => {
    const cleanupShortcut = electron.onShortcut((command) => {
      if (command === "toggle-timer") {
        const state = useDesktopStore.getState();
        state.setIsActive(!state.isActive);
      }
    });

    const cleanupAction = electron.onTimerAction((action) => {
      if (action === "toggle") {
        const state = useDesktopStore.getState();
        state.setIsActive(!state.isActive);
      }
    });

    const cleanupShieldAction = electron.onShieldAction((action) => {
      if (action === "toggle") {
        const state = useDesktopStore.getState();
        state.setShieldEnabled(!state.shield.enabled);
      }
    });

    const cleanupMini = electron.onMiniModeChange((enabled) => {
      useDesktopStore.setState({ isMiniMode: enabled });
    });

    return () => {
      cleanupShortcut();
      cleanupAction();
      cleanupShieldAction();
      cleanupMini();
    };
  }, []);

  useEffect(() => {
    const state = useDesktopStore.getState();
    electron.syncShieldState({
      shield: {
        enabled: shield.enabled,
        blockedSites: shield.blockedSites,
        blockedApps: shield.blockedApps,
      },
      session: {
        isActive,
        timerState,
        flowTimeElapsed: state.flowTimeElapsed,
        timeLeft: state.timeLeft,
      },
    });
  }, [shield, isActive, timerState, elapsedMinutes]);

  useEffect(() => {
    const handleViolation = (violation: ShieldViolation) => {
      const state = useDesktopStore.getState();
      const key = `${violation.kind}:${violation.match}`;
      const alreadyShown = state.shieldViolations.some(
        (v) => v.kind === violation.kind && v.match === violation.match,
      );
      if (alreadyShown) return;
      if (Date.now() < (shieldSnoozedUntil.current.get(key) ?? 0)) return;
      state.pushShieldViolation(violation);
    };

    return electron.onShieldViolation(handleViolation);
  }, []);

  const handleSnoozeShieldViolations = () => {
    const state = useDesktopStore.getState();
    const keys = state.shieldViolations.map((v) => `${v.kind}:${v.match}`);
    snoozeShieldKeys(keys);
    if (keys.length > 0) {
      electron.sendShieldOverlayAction("dismiss", keys);
    }
    state.dismissShieldViolations();
  };

  const handleClearShieldViolations = () => {
    useDesktopStore.getState().dismissShieldViolations();
  };

  useEffect(() => {
    return electron.onShieldOverlayAction((action, keys) => {
      const state = useDesktopStore.getState();
      if (action === "pause-timer") {
        state.setIsActive(false);
        state.dismissShieldViolations();
        showToast("Timer paused");
      } else if (action === "disable-shield") {
        state.setShieldEnabled(false);
        state.dismissShieldViolations();
      } else if (action === "dismiss") {
        const targets =
          keys.length > 0
            ? keys
            : state.shieldViolations.map((v) => `${v.kind}:${v.match}`);
        snoozeShieldKeys(targets);
        if (keys.length > 0) {
          for (const key of keys) {
            const sep = key.indexOf(":");
            if (sep === -1) continue;
            const kind = key.slice(0, sep) as ShieldViolation["kind"];
            const match = key.slice(sep + 1);
            if ((kind === "app" || kind === "site") && match) {
              state.resolveShieldViolation(kind, match);
            }
          }
        } else {
          state.dismissShieldViolations();
        }
      } else if (action === "terminate-cooldown") {
        // Cooldown is tracked in the main process.
      } else {
        state.dismissShieldViolations();
      }
    });
  }, [showToast]);

  return (
    <div className="desktop-shell">
      <GlobalTimerEngine />

      {isMiniMode ? (
        <MiniTimerCapsule />
      ) : (
        <>
          <TitleBar />

          <div className="desktop-body">
            <SidebarNav />

            <main className="desktop-main">
              {currentView === "FOCUS" && <FocusTimer onToast={showToast} />}
              {currentView === "TASKS" && <TasksPage />}
              {currentView === "JOURNAL" && <StatsJournal />}
              {currentView === "SHIELD" && <ShieldPage />}
              {currentView === "SETTINGS" && <SettingsPage onToast={showToast} />}
            </main>
          </div>

          {shieldViolations.length > 0 && (
            <ShieldBlockOverlay
              onSnooze={handleSnoozeShieldViolations}
              onClear={handleClearShieldViolations}
              onToast={showToast}
            />
          )}
        </>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};
