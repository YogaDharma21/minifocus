import React from "react";
import { useDesktopStore } from "../../lib/store";
import { formatClock } from "../../lib/stats";

export interface ShieldBlockedViewProps {
  target: string;
  seconds: number;
  onKeepFocusing: () => void;
  onPauseTimer: () => void;
}

export const ShieldBlockedView: React.FC<ShieldBlockedViewProps> = ({
  target,
  seconds,
  onKeepFocusing,
  onPauseTimer,
}) => {
  return (
    <section className="blocked-view" aria-label="Blocked page">
      <h1 className="blocked-title">{target} is blocked</h1>
      <div className="mono blocked-line">{formatClock(seconds)} remaining in flow</div>
      <div className="zen-actions" style={{ marginTop: 14 }}>
        <button type="button" className="btn-primary" onClick={onKeepFocusing}>
          Keep focusing
        </button>
        <button type="button" className="text-link" onClick={onPauseTimer}>
          Pause timer
        </button>
      </div>
    </section>
  );
};

interface ShieldBlockOverlayProps {
  onSnooze: () => void;
  onClear: () => void;
  onToast?: (message: string) => void;
}

export const ShieldBlockOverlay: React.FC<ShieldBlockOverlayProps> = ({
  onSnooze,
  onClear,
  onToast,
}) => {
  const shieldViolations = useDesktopStore((state) => state.shieldViolations);
  const flowTimeElapsed = useDesktopStore((state) => state.flowTimeElapsed);
  const timeLeft = useDesktopStore((state) => state.timeLeft);
  const timerState = useDesktopStore((state) => state.timerState);
  const setIsActive = useDesktopStore((state) => state.setIsActive);

  if (shieldViolations.length === 0) return null;

  const latest = shieldViolations[shieldViolations.length - 1];
  const target = latest.match || latest.process || "Item";
  const activeSeconds = timerState === "BREAK" ? timeLeft : flowTimeElapsed;

  const handlePauseTimer = () => {
    setIsActive(false);
    onClear();
    onToast?.("Timer paused");
  };

  return (
    <div className="blocked-overlay">
      <ShieldBlockedView
        target={target}
        seconds={activeSeconds}
        onKeepFocusing={onSnooze}
        onPauseTimer={handlePauseTimer}
      />
    </div>
  );
};
