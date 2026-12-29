import React, { useEffect, useState } from "react";
import { electron } from "../../lib/electron";
import type { ShieldViolation } from "../../lib/shield";
import { ShieldBlockedView } from "./ShieldBlockOverlay";

const STORAGE_KEY = "focus-desktop-storage-v2";

interface OverlayTimerSnapshot {
  isActive: boolean;
  timerState: "FLOW" | "BREAK";
  flowTimeElapsed: number;
  timeLeft: number;
  timerAnchorTimestamp: number | null;
  targetEndTime: number | null;
}

function readStorageSnapshot(): OverlayTimerSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        isActive: false,
        timerState: "FLOW",
        flowTimeElapsed: 0,
        timeLeft: 0,
        timerAnchorTimestamp: null,
        targetEndTime: null,
      };
    }
    const parsed = JSON.parse(raw);
    const state = parsed?.state ?? parsed;
    return {
      isActive: Boolean(state?.isActive),
      timerState: state?.timerState === "BREAK" ? "BREAK" : "FLOW",
      flowTimeElapsed:
        typeof state?.flowTimeElapsed === "number" ? Math.max(0, state.flowTimeElapsed) : 0,
      timeLeft: typeof state?.timeLeft === "number" ? Math.max(0, state.timeLeft) : 0,
      timerAnchorTimestamp:
        typeof state?.timerAnchorTimestamp === "number" ? state.timerAnchorTimestamp : null,
      targetEndTime: typeof state?.targetEndTime === "number" ? state.targetEndTime : null,
    };
  } catch {
    return {
      isActive: false,
      timerState: "FLOW",
      flowTimeElapsed: 0,
      timeLeft: 0,
      timerAnchorTimestamp: null,
      targetEndTime: null,
    };
  }
}

function resolveDisplaySeconds(snap: OverlayTimerSnapshot): number {
  const now = Date.now();
  if (snap.timerState === "BREAK") {
    if (snap.isActive && snap.targetEndTime) {
      return Math.max(0, Math.round((snap.targetEndTime - now) / 1000));
    }
    return snap.timeLeft;
  }
  if (snap.isActive && snap.timerAnchorTimestamp) {
    return Math.max(0, Math.floor((now - snap.timerAnchorTimestamp) / 1000));
  }
  return snap.flowTimeElapsed;
}

export const ShieldOverlayRoot: React.FC = () => {
  const [violations, setViolations] = useState<ShieldViolation[]>([]);
  const [snapshot, setSnapshot] = useState<OverlayTimerSnapshot>(readStorageSnapshot);
  const [, setTick] = useState(0);

  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.backgroundColor;
    const prevBodyBg = document.body.style.background;
    document.documentElement.classList.add("dark");
    document.documentElement.style.colorScheme = "dark";
    document.documentElement.style.backgroundColor = "transparent";
    document.body.style.background = "transparent";

    const syncFromStorage = () => setSnapshot(readStorageSnapshot());
    window.addEventListener("storage", syncFromStorage);
    window.addEventListener("focus", syncFromStorage);

    const cleanupViolation = electron.onShieldViolation((violation) => {
      syncFromStorage();
      setViolations((prev) => {
        const rest = prev.filter(
          (v) => !(v.kind === violation.kind && v.match === violation.match),
        );
        return [...rest.slice(-9), violation];
      });
    });

    const interval = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 1000);

    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.background = prevBodyBg;
      cleanupViolation();
      window.removeEventListener("storage", syncFromStorage);
      window.removeEventListener("focus", syncFromStorage);
      window.clearInterval(interval);
    };
  }, []);

  if (violations.length === 0) return null;

  const latest = violations[violations.length - 1];
  const violationKeys = violations.map((v) => `${v.kind}:${v.match}`);
  const target = latest.match || latest.process || "Item";
  const seconds = resolveDisplaySeconds(snapshot);

  return (
    <div className="blocked-overlay">
      <ShieldBlockedView
        target={target}
        seconds={seconds}
        onKeepFocusing={() => {
          electron.sendShieldOverlayAction("dismiss", violationKeys);
          setViolations([]);
        }}
        onPauseTimer={() => {
          electron.sendShieldOverlayAction("pause-timer");
          setViolations([]);
        }}
      />
    </div>
  );
};
