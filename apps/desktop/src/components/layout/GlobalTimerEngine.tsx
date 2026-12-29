import React, { useEffect } from "react";
import { useDesktopStore } from "../../lib/store";
import { electron } from "../../lib/electron";

export const GlobalTimerEngine: React.FC = () => {
  const isActive = useDesktopStore((state) => state.isActive);
  const timerState = useDesktopStore((state) => state.timerState);

  useEffect(() => {
    if (!isActive) return;

    const syncTick = () => {
      const state = useDesktopStore.getState();
      if (!state.isActive) return;
      const now = Date.now();

      if (state.timerState === "BREAK") {
        let targetEnd = state.targetEndTime;
        if (!targetEnd) {
          targetEnd = now + Math.max(0, state.timeLeft) * 1000;
          state.setTargetEndTime(targetEnd);
        }
        const remaining = Math.max(0, Math.round((targetEnd - now) / 1000));
        if (remaining <= 0) {
          electron.showNotification("Break finished", "Ready for flow.");
          if (state.autoStartFlow) {
            useDesktopStore.setState({
              timerState: "FLOW",
              timeLeft: 0,
              flowTimeElapsed: 0,
              isActive: true,
              timerAnchorTimestamp: now,
              targetEndTime: null,
              sessionStartTime: new Date(now).toISOString(),
            });
          } else {
            useDesktopStore.setState({
              timerState: "FLOW",
              timeLeft: 0,
              flowTimeElapsed: 0,
              isActive: false,
              timerAnchorTimestamp: null,
              targetEndTime: null,
              sessionStartTime: null,
            });
          }
          return;
        }
        if (remaining !== state.timeLeft) {
          state.setTimeLeft(remaining);
        }
      } else {
        let anchor = state.timerAnchorTimestamp;
        if (!anchor) {
          anchor = now - Math.max(0, state.flowTimeElapsed) * 1000;
          state.setTimerAnchorTimestamp(anchor);
        }
        const elapsed = Math.max(0, Math.floor((now - anchor) / 1000));
        if (elapsed !== state.flowTimeElapsed) {
          state.setFlowTimeElapsed(elapsed);
        }
      }
    };

    syncTick();
    const interval = setInterval(syncTick, 1000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncTick();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isActive, timerState]);

  return null;
};
