import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { useAppStore } from "@/lib/store";

export function useTimerEngine() {
  const {
    isActive,
    timerState,
    autoStartFlow,
    setTimeLeft,
    setIsActive,
    setTimerState,
  } = useAppStore(
    useShallow((s) => ({
      isActive: s.isActive,
      timerState: s.timerState,
      autoStartFlow: s.autoStartFlow,
      setTimeLeft: s.setTimeLeft,
      setIsActive: s.setIsActive,
      setTimerState: s.setTimerState,
    })),
  );

  const lastTickRef = useRef<number>(0);

  useEffect(() => {
    if (!isActive) return;

    lastTickRef.current = Date.now();

    const tick = () => {
      const now = Date.now();
      if (now < lastTickRef.current) {
        lastTickRef.current = now;
        return;
      }

      const delta = Math.floor((now - lastTickRef.current) / 1000);
      if (delta <= 0) return;

      lastTickRef.current += delta * 1000;

      if (timerState === "BREAK") {
        const current = useAppStore.getState().timeLeft;
        const next = current - delta;
        if (next <= 0) {
          setTimeLeft(0);
          setTimerState("FLOW");
          if (!autoStartFlow) {
            setIsActive(false);
          }
          return;
        }
        setTimeLeft(next);
        return;
      }

      setTimeLeft((prev) => prev + delta);
    };

    const interval = setInterval(tick, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", tick);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", tick);
    };
  }, [isActive, timerState, autoStartFlow, setTimeLeft, setIsActive, setTimerState]);
}
