import React, { useEffect, useRef, useState } from "react";
import { getBreakDuration } from "@minifocus/utils";
import { useDesktopStore } from "../../lib/store";
import { electron } from "../../lib/electron";
import { formatClock } from "../../lib/stats";

interface FocusTimerProps {
  onToast?: (message: string) => void;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({ onToast }) => {
  const timeLeft = useDesktopStore((state) => state.timeLeft);
  const flowTimeElapsed = useDesktopStore((state) => state.flowTimeElapsed);
  const timerState = useDesktopStore((state) => state.timerState);
  const isActive = useDesktopStore((state) => state.isActive);
  const autoStartBreak = useDesktopStore((state) => state.autoStartBreak);
  const autoStartFlow = useDesktopStore((state) => state.autoStartFlow);
  const breakRatio = useDesktopStore((state) => state.breakRatio);
  const tasks = useDesktopStore((state) => state.tasks);
  const selectedTaskId = useDesktopStore((state) => state.selectedTaskId);
  const setSelectedTaskId = useDesktopStore((state) => state.setSelectedTaskId);
  const setIsActive = useDesktopStore((state) => state.setIsActive);
  const addSession = useDesktopStore((state) => state.addSession);
  const setMiniMode = useDesktopStore((state) => state.setMiniMode);

  const [menuOpen, setMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const liveRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const announce = (msg: string) => {
    if (liveRef.current) liveRef.current.textContent = msg;
  };

  const openTasks = tasks.filter((t) => !t.completed);
  const attachedTask = openTasks.find((t) => t.id === selectedTaskId) ?? null;
  const activeSeconds = timerState === "BREAK" ? timeLeft : flowTimeElapsed;
  const hasElapsed = isActive || flowTimeElapsed > 0 || timerState === "BREAK";

  const handleToggle = () => {
    const next = !isActive;
    setIsActive(next);
    announce(next ? (timerState === "BREAK" ? "Break running" : "Flow running") : "Timer paused");
  };

  const handleReset = () => {
    useDesktopStore.setState({
      isActive: false,
      timerState: "FLOW",
      flowTimeElapsed: 0,
      timeLeft: 0,
      timerAnchorTimestamp: null,
      targetEndTime: null,
      sessionStartTime: null,
    });
    announce("Timer reset");
  };

  const handleDone = () => {
    const now = Date.now();
    if (timerState === "BREAK") {
      useDesktopStore.setState({
        timerState: "FLOW",
        timeLeft: 0,
        flowTimeElapsed: 0,
        isActive: autoStartFlow,
        timerAnchorTimestamp: autoStartFlow ? now : null,
        targetEndTime: null,
        sessionStartTime: autoStartFlow ? new Date(now).toISOString() : null,
      });
      announce("Ready for flow");
      onToast?.("Ready for flow");
      return;
    }

    if (flowTimeElapsed <= 0) {
      useDesktopStore.setState({
        timerState: "FLOW",
        flowTimeElapsed: 0,
        timeLeft: 0,
        isActive: false,
        timerAnchorTimestamp: null,
        targetEndTime: null,
        sessionStartTime: null,
      });
      return;
    }

    const durationWorked = flowTimeElapsed;
    const breakSeconds = getBreakDuration(durationWorked, breakRatio);
    const focused = tasks.find((t) => t.id === selectedTaskId);

    addSession({
      id: crypto.randomUUID(),
      date: new Date(now).toISOString(),
      duration: durationWorked,
      mode: "STOPWATCH",
      taskId: focused?.id,
      taskName: focused?.text,
    });

    if (breakSeconds > 0) {
      const breakMinutes = Math.round(breakSeconds / 60);
      const toastText = breakMinutes >= 1 ? `Break ${breakMinutes}m` : `Break ${breakSeconds}s`;

      electron.showNotification("Flow session complete", `${toastText} earned.`);

      useDesktopStore.setState({
        timerState: "BREAK",
        flowTimeElapsed: 0,
        timeLeft: breakSeconds,
        isActive: autoStartBreak,
        timerAnchorTimestamp: null,
        targetEndTime: autoStartBreak ? now + breakSeconds * 1000 : null,
        sessionStartTime: autoStartBreak ? new Date(now).toISOString() : null,
      });
      announce(toastText);
      onToast?.(toastText);
      return;
    }

    useDesktopStore.setState({
      timerState: "FLOW",
      flowTimeElapsed: 0,
      timeLeft: 0,
      isActive: false,
      timerAnchorTimestamp: null,
      targetEndTime: null,
      sessionStartTime: null,
    });
    announce("Session saved");
    onToast?.("Session saved");
  };

  return (
    <section className="zen-focus" aria-label="Focus timer">
      <div ref={liveRef} role="status" aria-live="polite" aria-atomic="true" className="sr-only" />

      <div className="zen-state">{timerState === "BREAK" ? "Break" : "Flow"}</div>
      <div className="zen-clock">{formatClock(activeSeconds)}</div>

      <div className="popover-anchor" ref={popoverRef}>
        <button
          type="button"
          className={`text-link ${attachedTask ? "" : "is-subtle"}`}
          aria-expanded={menuOpen}
          aria-haspopup="listbox"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="truncate" style={{ maxWidth: 260 }}>
            {attachedTask ? attachedTask.text : "Attach task"}
          </span>
        </button>

        {menuOpen && (
          <div className="overlay popover-menu" role="listbox" aria-label="Attach task">
            <button
              type="button"
              role="option"
              aria-selected={!selectedTaskId}
              className={`menu-item ${!selectedTaskId ? "is-active" : ""}`}
              onClick={() => {
                setSelectedTaskId(null);
                setMenuOpen(false);
              }}
            >
              <span>No task</span>
            </button>
            {openTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                role="option"
                aria-selected={task.id === selectedTaskId}
                className={`menu-item ${task.id === selectedTaskId ? "is-active" : ""}`}
                onClick={() => {
                  setSelectedTaskId(task.id);
                  setMenuOpen(false);
                }}
              >
                <span className="truncate">{task.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="zen-actions">
        <button type="button" className="btn-primary" onClick={handleToggle}>
          {isActive ? "Pause" : "Start"}
        </button>
        {hasElapsed && (
          <>
            <button type="button" className="text-link" onClick={handleReset}>
              Reset
            </button>
            <button type="button" className="text-link" onClick={handleDone}>
              Done
            </button>
          </>
        )}
      </div>

      <button
        type="button"
        className="text-link is-subtle"
        style={{ marginTop: 10 }}
        onClick={() => setMiniMode(true)}
      >
        Mini
      </button>
    </section>
  );
};
