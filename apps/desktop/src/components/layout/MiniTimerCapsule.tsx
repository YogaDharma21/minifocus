import React from "react";
import { useDesktopStore } from "../../lib/store";
import { formatClock } from "../../lib/stats";

export const MiniTimerCapsule: React.FC = () => {
  const timeLeft = useDesktopStore((state) => state.timeLeft);
  const flowTimeElapsed = useDesktopStore((state) => state.flowTimeElapsed);
  const timerState = useDesktopStore((state) => state.timerState);
  const isActive = useDesktopStore((state) => state.isActive);
  const setIsActive = useDesktopStore((state) => state.setIsActive);
  const setMiniMode = useDesktopStore((state) => state.setMiniMode);

  const activeSeconds = timerState === "BREAK" ? timeLeft : flowTimeElapsed;

  return (
    <div className="mini-capsule drag-region">
      <div>
        <div className="mini-state">
          {timerState === "BREAK" ? "Break" : "Flow"}
        </div>
        <div className="mini-clock">{formatClock(activeSeconds)}</div>
      </div>

      <div className="row no-drag" style={{ gap: 10 }}>
        <button
          type="button"
          className="btn-primary mini-start-btn"
          onClick={() => setIsActive(!isActive)}
        >
          {isActive ? "Pause" : "Start"}
        </button>
        <button
          type="button"
          className="text-link is-subtle"
          onClick={() => setMiniMode(false)}
        >
          Expand
        </button>
      </div>
    </div>
  );
};
