import { useEffect, useState } from "react";
import { AppStateData } from "../types";
import {
  getStoredState,
  saveStoredState,
  subscribeToStateChanges,
  getEffectiveTimeLeft,
  isShieldEnforcing,
} from "../lib/storage";
import "../index.css";

function getSafeHttpUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function Blocked() {
  const [state, setState] = useState<AppStateData | null>(null);
  const [safeTargetUrl, setSafeTargetUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
    document.documentElement.style.colorScheme = "dark";
    document.body.classList.add("dark");
    document.body.classList.remove("light");

    const params = new URLSearchParams(window.location.search);
    setSafeTargetUrl(getSafeHttpUrl(params.get("target") || ""));

    getStoredState().then(setState);
    const unsubscribe = subscribeToStateChanges(setState);
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!state?.isActive) return;
    const interval = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [state?.isActive]);

  useEffect(() => {
    if (!state || !safeTargetUrl) return;
    if (!isShieldEnforcing(state)) {
      window.location.assign(safeTargetUrl);
    }
  }, [state, safeTargetUrl]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timeout);
  }, [toast]);

  const handleKeepFocusing = () => {
    if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
      window.location.assign(chrome.runtime.getURL("popup.html"));
      return;
    }
    window.history.back();
  };

  const handlePauseTimer = async () => {
    if (!state) return;
    const current = getEffectiveTimeLeft(state);
    await saveStoredState({
      isActive: false,
      timeLeft: current,
      timerAnchorTimestamp: null,
      targetEndTime: null,
    });
    setToast("Timer paused");
  };

  const effectiveTime = state ? getEffectiveTimeLeft(state) : 0;
  const mins = String(Math.floor(effectiveTime / 60)).padStart(2, "0");
  const secs = String(effectiveTime % 60).padStart(2, "0");

  let displayDomain = "This site";
  if (safeTargetUrl) {
    try {
      displayDomain = new URL(safeTargetUrl).hostname || "This site";
    } catch {
      displayDomain = "This site";
    }
  }

  return (
    <main className="blocked-view" aria-label="Blocked page">
      <h1 className="blocked-title">{displayDomain} is blocked</h1>
      <div className="mono blocked-time">
        {mins}:{secs} in flow
      </div>
      <div className="zen-actions" style={{ marginTop: 14 }}>
        <button type="button" className="btn-primary" onClick={handleKeepFocusing}>
          Keep focusing
        </button>
        <button type="button" className="text-link" onClick={handlePauseTimer}>
          Pause timer
        </button>
      </div>
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  );
}
