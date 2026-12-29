"use client";

import Link from "next/link";
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { BreakRatio } from "@minifocus/types";
import { downloadFile } from "@minifocus/utils";
import { useAppStore } from "@/lib/store";
import { getStreakDays, getTodayMinutes } from "@/lib/stats";

interface SettingsPageProps {
  onToast: (message: string) => void;
}

const RATIOS: BreakRatio[] = ["1/5", "1/4", "1/3"];

export function SettingsPage({ onToast }: SettingsPageProps) {
  const {
    breakRatio,
    autoStartBreak,
    autoStartFlow,
    tasks,
    sessions,
    timerState,
    timeLeft,
    setBreakRatio,
    setAutoStartBreak,
    setAutoStartFlow,
    resetAllData,
  } = useAppStore(
    useShallow((s) => ({
      breakRatio: s.breakRatio,
      autoStartBreak: s.autoStartBreak,
      autoStartFlow: s.autoStartFlow,
      tasks: s.tasks,
      sessions: s.sessions,
      timerState: s.timerState,
      timeLeft: s.timeLeft,
      setBreakRatio: s.setBreakRatio,
      setAutoStartBreak: s.setAutoStartBreak,
      setAutoStartFlow: s.setAutoStartFlow,
      resetAllData: s.resetAllData,
    })),
  );

  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJson = () => {
    const liveElapsed = timerState === "FLOW" ? timeLeft : 0;
    const payload = {
      tasks,
      settings: {
        breakRatio,
        autoStartBreak,
        autoStartFlow,
      },
      sessions,
      todayMinutes: getTodayMinutes(sessions, liveElapsed),
      streakDays: getStreakDays(sessions, liveElapsed),
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      "minifocus.json",
      "application/json",
    );
    onToast("Exported minifocus.json");
  };

  const handleConfirmReset = () => {
    resetAllData();
    setConfirmReset(false);
    onToast("Data cleared");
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
        <button type="button" className="text-link" onClick={handleExportJson}>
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

      <div style={{ marginTop: "32px" }}>
        <Link href="/lost-flow" prefetch={false} className="text-link is-subtle">
          404
        </Link>
      </div>
    </section>
  );
}
