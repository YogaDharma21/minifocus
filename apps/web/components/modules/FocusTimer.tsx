"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { getBreakDuration } from "@minifocus/utils";
import { useAppStore } from "@/lib/store";
import { formatClock } from "@/lib/stats";

interface FocusTimerProps {
  onToast: (message: string) => void;
}

export function FocusTimer({ onToast }: FocusTimerProps) {
  const {
    timerState,
    timeLeft,
    isActive,
    autoStartBreak,
    autoStartFlow,
    breakRatio,
    tasks,
    selectedTaskId,
    setTimerState,
    setTimeLeft,
    setIsActive,
    setSelectedTaskId,
    addSession,
  } = useAppStore(
    useShallow((s) => ({
      timerState: s.timerState,
      timeLeft: s.timeLeft,
      isActive: s.isActive,
      autoStartBreak: s.autoStartBreak,
      autoStartFlow: s.autoStartFlow,
      breakRatio: s.breakRatio,
      tasks: s.tasks,
      selectedTaskId: s.selectedTaskId,
      setTimerState: s.setTimerState,
      setTimeLeft: s.setTimeLeft,
      setIsActive: s.setIsActive,
      setSelectedTaskId: s.setSelectedTaskId,
      addSession: s.addSession,
    })),
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const liveRegionRef = useRef<HTMLDivElement>(null);
  const prevPhaseRef = useRef(timerState);
  const prevActiveRef = useRef(isActive);

  const openTasks = useMemo(
    () => tasks.filter((task) => !task.completed),
    [tasks],
  );

  const attachedTask = useMemo(
    () => openTasks.find((task) => task.id === selectedTaskId) ?? null,
    [openTasks, selectedTaskId],
  );

  const hasElapsed = isActive || timeLeft > 0 || timerState === "BREAK";

  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevActive = prevActiveRef.current;

    if (prevPhase === "BREAK" && timerState === "FLOW" && liveRegionRef.current) {
      liveRegionRef.current.textContent = isActive
        ? "Break finished. Flow started."
        : "Break finished.";
    } else if (prevActive !== isActive && liveRegionRef.current) {
      if (isActive) {
        liveRegionRef.current.textContent =
          timerState === "BREAK" ? "Break started." : "Flow started.";
      } else if (timeLeft > 0 || timerState === "BREAK") {
        liveRegionRef.current.textContent = "Timer paused.";
      }
    }

    prevPhaseRef.current = timerState;
    prevActiveRef.current = isActive;
  }, [timerState, isActive, timeLeft]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        anchorRef.current &&
        event.target instanceof Node &&
        !anchorRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleToggleTimer = () => {
    setIsActive(!isActive);
  };

  const handleReset = () => {
    setIsActive(false);
    setTimerState("FLOW");
    setTimeLeft(0);
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = "Timer reset.";
    }
  };

  const handleDone = () => {
    if (timerState === "FLOW") {
      if (timeLeft > 0) {
        addSession({
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          duration: timeLeft,
          mode: "FLOW",
          taskId: attachedTask?.id,
          taskName: attachedTask?.text,
        });
      }

      const breakSeconds = getBreakDuration(timeLeft, breakRatio);
      if (breakSeconds > 0) {
        setTimerState("BREAK");
        setTimeLeft(breakSeconds);
        setIsActive(autoStartBreak);
        const label =
          breakSeconds >= 60
            ? `Break ${Math.round(breakSeconds / 60)}m`
            : `Break ${breakSeconds}s`;
        onToast(label);
      } else {
        setIsActive(false);
        setTimerState("FLOW");
        setTimeLeft(0);
        if (timeLeft > 0) {
          onToast("Session saved");
        }
      }
      return;
    }

    setTimerState("FLOW");
    setTimeLeft(0);
    setIsActive(autoStartFlow);
    onToast("Ready for flow");
  };

  const handleSelectTask = (taskId: string | null) => {
    setSelectedTaskId(taskId);
    setMenuOpen(false);
  };

  return (
    <section className="zen-focus" aria-label="Focus timer">
      <div
        ref={liveRegionRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      <div className="zen-state">
        {timerState === "BREAK" ? "Break" : "Flow"}
      </div>

      <div
        className="zen-clock"
        role="timer"
        aria-label={`${timerState === "BREAK" ? "Break time remaining" : "Flow time elapsed"} ${formatClock(timeLeft)}`}
      >
        {formatClock(timeLeft)}
      </div>

      <div className="popover-anchor" ref={anchorRef}>
        <button
          type="button"
          className={`text-link ${attachedTask ? "" : "is-subtle"}`}
          aria-expanded={menuOpen}
          aria-haspopup="listbox"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="truncate" style={{ maxWidth: "240px" }}>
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
              onClick={() => handleSelectTask(null)}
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
                onClick={() => handleSelectTask(task.id)}
              >
                <span className="truncate">{task.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="zen-actions">
        <button type="button" className="btn-primary" onClick={handleToggleTimer}>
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
    </section>
  );
}
