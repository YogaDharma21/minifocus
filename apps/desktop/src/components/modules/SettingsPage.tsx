import React, { useState } from "react";
import { downloadFile } from "@minifocus/utils";
import type { BreakRatio } from "@minifocus/types";
import { useDesktopStore } from "../../lib/store";
import { computeStreakDays, computeTodayMinutes } from "../../lib/stats";

interface SettingsPageProps {
  onToast?: (message: string) => void;
}

const RATIOS: BreakRatio[] = ["1/5", "1/4", "1/3"];

export const SettingsPage: React.FC<SettingsPageProps> = ({ onToast }) => {
  const breakRatio = useDesktopStore((state) => state.breakRatio);
  const autoStartBreak = useDesktopStore((state) => state.autoStartBreak);
  const autoStartFlow = useDesktopStore((state) => state.autoStartFlow);
  const setBreakRatio = useDesktopStore((state) => state.setBreakRatio);
  const setAutoStartBreak = useDesktopStore((state) => state.setAutoStartBreak);
  const setAutoStartFlow = useDesktopStore((state) => state.setAutoStartFlow);
  const resetAllData = useDesktopStore((state) => state.resetAllData);

  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    const state = useDesktopStore.getState();
    const liveElapsed =
      state.isActive && state.timerState === "FLOW" ? state.flowTimeElapsed : 0;
    const payload = {
      tasks: state.tasks,
      settings: {
        breakRatio: state.breakRatio,
        autoStartBreak: state.autoStartBreak,
        autoStartFlow: state.autoStartFlow,
      },
      shield: {
        enabled: state.shield.enabled,
        blockedSites: state.shield.blockedSites,
        blockedApps: state.shield.blockedApps,
      },
      sessions: state.sessions,
      todayMinutes: computeTodayMinutes(state.sessions, liveElapsed),
      streakDays: computeStreakDays(state.sessions, liveElapsed),
    };
    downloadFile(JSON.stringify(payload, null, 2), "minifocus.json", "application/json");
    onToast?.("Exported minifocus.json");
  };

  const handleConfirmReset = () => {
    resetAllData();
    setConfirmReset(false);
    onToast?.("Data cleared");
  };

  return (
    <section className="col-520" aria-label="Settings">
      <div className="setting-row">
        <span className="setting-label">Break ratio</span>
        <div className="ratio-group" role="group" aria-label="Break ratio">
          {RATIOS.map((ratio) => (
            <button
              key={ratio}
              type="button"
              className="ratio-btn"
              aria-pressed={breakRatio === ratio}
              onClick={() => setBreakRatio(ratio)}
            >
              {ratio}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-row">
        <span className="setting-label">Auto-start break</span>
        <button
          type="button"
          className="switch"
          role="switch"
          aria-checked={autoStartBreak}
          aria-label="Auto-start break"
          onClick={() => setAutoStartBreak(!autoStartBreak)}
        />
      </div>

      <div className="setting-row">
        <span className="setting-label">Auto-start flow</span>
        <button
          type="button"
          className="switch"
          role="switch"
          aria-checked={autoStartFlow}
          aria-label="Auto-start flow"
          onClick={() => setAutoStartFlow(!autoStartFlow)}
        />
      </div>

      <div className="setting-row">
        <span className="setting-label">Export JSON</span>
        <button type="button" className="text-link" onClick={handleExport}>
          Download
        </button>
      </div>

      <div className="setting-row">
        <span className="setting-label">Reset data</span>
        {confirmReset ? (
          <div className="row">
            <button
              type="button"
              className="text-link is-subtle"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="text-link"
              style={{ color: "var(--fg)" }}
              onClick={handleConfirmReset}
            >
              Confirm
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="text-link is-subtle"
            onClick={() => setConfirmReset(true)}
          >
            Reset
          </button>
        )}
      </div>
    </section>
  );
};
