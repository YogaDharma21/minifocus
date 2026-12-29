import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, CloseIcon } from "@minifocus/ui";
import { getBreakDuration } from "@minifocus/utils";
import { AnnualHeatmap } from "./components/AnnualHeatmap";
import { downloadBackupJson } from "../lib/data-hub";
import {
  DAYS_OF_WEEK,
  DEFAULT_STATE,
  calculateStreaksFromSessions,
  getCachedState,
  getEffectiveTimeLeft,
  getStoredState,
  getTodayMinutesFromSessions,
  getWeeklyMinutesFromSessions,
  normalizeSite,
  replaceStoredState,
  saveStoredState,
  subscribeToStateChanges,
} from "../lib/storage";
import type { AppStateData, BreakRatio, Session, TaskItem } from "../types";
import "../index.css";

type ExtensionTab = "focus" | "tasks" | "shield" | "stats" | "settings";

const TABS: readonly { id: ExtensionTab; label: string }[] = [
  { id: "focus", label: "Focus" },
  { id: "tasks", label: "Tasks" },
  { id: "shield", label: "Shield" },
  { id: "stats", label: "Stats" },
  { id: "settings", label: "Settings" },
];

const BREAK_RATIOS: readonly BreakRatio[] = ["1/5", "1/4", "1/3"];

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Popup() {
  const [state, setState] = useState<AppStateData | null>(getCachedState());
  const [activeTab, setActiveTab] = useState<ExtensionTab>("focus");
  const [taskMenuOpen, setTaskMenuOpen] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [newRule, setNewRule] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ text: string; left: number; top: number } | null>(null);
  const [, setTick] = useState(0);

  const popoverRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveRegionRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  const announce = (msg: string) => {
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = msg;
    }
  };

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
    document.documentElement.style.colorScheme = "dark";
    document.body.classList.add("dark");
    document.body.classList.remove("light");

    getStoredState().then(setState);
    const unsubscribe = subscribeToStateChanges(setState);
    return () => {
      unsubscribe();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!state?.isActive) return;
    const interval = setInterval(() => {
      setTick((t) => t + 1);
      if (
        state.timerState === "BREAK" &&
        state.targetEndTime &&
        state.targetEndTime <= Date.now() &&
        typeof chrome !== "undefined" &&
        chrome.runtime?.sendMessage
      ) {
        chrome.runtime.sendMessage({ target: "background", action: "CHECK_BREAK_END" }).catch(() => {});
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [state?.isActive, state?.timerState, state?.targetEndTime]);

  useEffect(() => {
    if (!taskMenuOpen) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(ev.target as Node)) {
        setTaskMenuOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setTaskMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [taskMenuOpen]);

  useEffect(() => {
    const positionTip = (el: Element, x: number, y: number) => {
      const text = el.getAttribute("data-tip");
      if (!text) return;
      const estimatedWidth = Math.max(80, text.length * 7 + 18);
      setTooltip({
        text,
        left: Math.max(8, Math.min(window.innerWidth - estimatedWidth - 8, x + 10)),
        top: Math.max(8, y - 34),
      });
    };

    const onPointerMove = (ev: PointerEvent) => {
      const target = (ev.target as Element | null)?.closest("[data-tip]");
      if (target) positionTip(target, ev.clientX, ev.clientY);
      else setTooltip(null);
    };

    const onFocusIn = (ev: FocusEvent) => {
      const target = (ev.target as Element | null)?.closest("[data-tip]");
      if (target) {
        const rect = target.getBoundingClientRect();
        positionTip(target, rect.left + rect.width / 2, rect.top);
      }
    };

    const onHide = () => setTooltip(null);
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setTooltip(null);
    };

    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerleave", onHide);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onHide);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onHide);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onHide);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const updateState = (updates: Partial<AppStateData>) => {
    setState((prev) => (prev ? { ...prev, ...updates } : prev));
    saveStoredState(updates).then(setState);
  };

  const switchTab = (tab: ExtensionTab) => {
    setActiveTab(tab);
    setTaskMenuOpen(false);
    setConfirmReset(false);
    setTooltip(null);
  };

  const openTasks = useMemo(() => (state?.tasks || []).filter((t) => !t.completed), [state?.tasks]);
  const completedTasks = useMemo(() => (state?.tasks || []).filter((t) => t.completed), [state?.tasks]);

  const attachedTask = useMemo(
    () => openTasks.find((t) => t.id === state?.selectedTaskId) || null,
    [openTasks, state?.selectedTaskId]
  );

  const effectiveTime = state ? getEffectiveTimeLeft(state) : 0;
  const liveFlowElapsed = state && state.timerState === "FLOW" ? effectiveTime : 0;
  const todayMinutes = (state?.stats.todayMinutes ?? 0) + Math.round(liveFlowElapsed / 60);
  const todayDayIndex = new Date().getDay();

  const trendDays = useMemo(() => {
    const weekly = state?.stats.weeklyMinutes || {};
    return DAYS_OF_WEEK.map((day, idx) => {
      const base = weekly[day] || 0;
      const min = idx === todayDayIndex ? base + Math.round(liveFlowElapsed / 60) : base;
      return { day, min };
    });
  }, [state?.stats.weeklyMinutes, todayDayIndex, liveFlowElapsed]);

  if (!state) {
    return (
      <div className="ext-frame">
        <div className="zen-focus">
          <span className="subtle" style={{ fontSize: 12 }}>
            Loading
          </span>
        </div>
      </div>
    );
  }

  const hasElapsed = state.isActive || state.timeLeft > 0 || effectiveTime > 0 || state.timerState === "BREAK";

  const handleToggleTimer = () => {
    const current = getEffectiveTimeLeft(state);
    if (!state.isActive) {
      if (state.timerState === "FLOW") {
        updateState({
          isActive: true,
          timerAnchorTimestamp: Date.now() - current * 1000,
          targetEndTime: null,
        });
        announce("Focus session started.");
      } else {
        const duration = current > 0 ? current : 300;
        updateState({
          isActive: true,
          timeLeft: duration,
          targetEndTime: Date.now() + duration * 1000,
          timerAnchorTimestamp: null,
        });
        announce("Break resumed.");
      }
      return;
    }

    updateState({
      isActive: false,
      timeLeft: current,
      timerAnchorTimestamp: null,
      targetEndTime: null,
    });
    announce("Timer paused.");
  };

  const handleResetTimer = () => {
    updateState({
      isActive: false,
      timerState: "FLOW",
      timeLeft: 0,
      timerAnchorTimestamp: null,
      targetEndTime: null,
    });
    announce("Timer reset.");
  };

  const handleDoneSession = () => {
    if (state.timerState === "BREAK") {
      const autoStart = state.timerSettings.autoStartTimer;
      updateState({
        isActive: autoStart,
        timerState: "FLOW",
        timeLeft: 0,
        timerAnchorTimestamp: autoStart ? Date.now() : null,
        targetEndTime: null,
      });
      showToast("Ready for flow");
      announce("Ready for flow.");
      return;
    }

    if (state.isActive && typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ target: "background", action: "RESTORE_BLOCKED_TABS" }).catch(() => {});
    }

    const duration = getEffectiveTimeLeft(state);
    const nextSessions: Session[] =
      duration > 0
        ? [
            {
              id: createId(),
              date: new Date().toISOString(),
              duration,
              mode: "FLOW",
              taskId: attachedTask?.id,
              taskName: attachedTask?.text,
            },
            ...state.sessions,
          ]
        : state.sessions;

    const breakSec = getBreakDuration(duration, state.timerSettings.breakRatio);
    const streaks = calculateStreaksFromSessions(nextSessions);

    if (breakSec > 0) {
      const autoStartBreak = state.timerSettings.autoStartBreak;
      updateState({
        isActive: autoStartBreak,
        timerState: "BREAK",
        timeLeft: breakSec,
        timerAnchorTimestamp: null,
        targetEndTime: autoStartBreak ? Date.now() + breakSec * 1000 : null,
        sessions: nextSessions,
        stats: {
          todayMinutes: getTodayMinutesFromSessions(nextSessions),
          weeklyMinutes: getWeeklyMinutesFromSessions(nextSessions),
          streakDays: streaks.current,
          longestStreak: streaks.best,
        },
      });

      const label = breakSec >= 60 ? `Break ${Math.round(breakSec / 60)}m` : `Break ${breakSec}s`;
      showToast(label);
      announce(`${label}.`);
      return;
    }

    updateState({
      isActive: false,
      timerState: "FLOW",
      timeLeft: 0,
      timerAnchorTimestamp: null,
      targetEndTime: null,
      sessions: nextSessions,
      stats: {
        todayMinutes: getTodayMinutesFromSessions(nextSessions),
        weeklyMinutes: getWeeklyMinutesFromSessions(nextSessions),
        streakDays: streaks.current,
        longestStreak: streaks.best,
      },
    });
    if (duration > 0) {
      showToast("Session saved");
      announce("Session saved.");
    }
  };

  const handleAddTask = (ev: React.FormEvent) => {
    ev.preventDefault();
    const text = newTask.trim();
    if (!text) return;
    const item: TaskItem = {
      id: createId(),
      text,
      completed: false,
    };
    updateState({ tasks: [item, ...state.tasks] });
    setNewTask("");
  };

  const handleToggleTask = (id: string) => {
    let clearSelected = false;
    const nextTasks = state.tasks.map((task) => {
      if (task.id !== id) return task;
      const completed = !task.completed;
      if (completed && state.selectedTaskId === id) {
        clearSelected = true;
      }
      return {
        id: task.id,
        text: task.text,
        completed,
        ...(completed ? { completedAt: new Date().toISOString() } : {}),
      };
    });
    updateState({
      tasks: nextTasks,
      selectedTaskId: clearSelected ? null : state.selectedTaskId,
    });
  };

  const handleDeleteTask = (id: string) => {
    updateState({
      tasks: state.tasks.filter((task) => task.id !== id),
      selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
    });
  };

  const handleFocusTask = (task: TaskItem) => {
    if (task.completed) return;
    updateState({ selectedTaskId: task.id });
    switchTab("focus");
  };

  const handleAddRule = (ev: React.FormEvent) => {
    ev.preventDefault();
    const clean = normalizeSite(newRule);
    if (!clean) return;
    if (state.shield.blockedSites.includes(clean)) {
      setNewRule("");
      return;
    }
    updateState({
      shield: {
        ...state.shield,
        blockedSites: [...state.shield.blockedSites, clean],
      },
    });
    setNewRule("");
  };

  const handleRemoveRule = (site: string) => {
    updateState({
      shield: {
        ...state.shield,
        blockedSites: state.shield.blockedSites.filter((item) => item !== site),
      },
    });
  };

  const handleExportJson = async () => {
    try {
      await downloadBackupJson();
      showToast("Exported minifocus.json");
    } catch {
      showToast("Export failed");
    }
  };

  const handleConfirmReset = async () => {
    if (state.isActive && typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ target: "background", action: "RESTORE_BLOCKED_TABS" }).catch(() => {});
    }
    const fresh = await replaceStoredState(DEFAULT_STATE);
    setState(fresh);
    setConfirmReset(false);
    setNewTask("");
    setNewRule("");
    showToast("Data cleared");
  };

  const renderTaskRow = (task: TaskItem) => (
    <div className="flat-row" key={task.id}>
      <button
        type="button"
        className={`check-btn${task.completed ? " is-done" : ""}`}
        aria-label={`Toggle ${task.text}`}
        aria-pressed={task.completed}
        onClick={() => handleToggleTask(task.id)}
      >
        <span className="check-box">{task.completed ? <CheckIcon size={11} /> : null}</span>
      </button>
      <button
        type="button"
        className={`task-title-btn truncate${task.completed ? " is-done" : ""}`}
        onClick={() => handleFocusTask(task)}
      >
        {task.text}
      </button>
      <button
        type="button"
        className="icon-btn row-del"
        aria-label={`Delete ${task.text}`}
        onClick={() => handleDeleteTask(task.id)}
      >
        <CloseIcon size={14} />
      </button>
    </div>
  );

  const renderTrendStrip = () => {
    const max = Math.max(60, ...trendDays.map((d) => d.min));
    const w = 420;
    const h = 104;
    const padB = 24;
    const padT = 8;
    const plotH = h - padB - padT;
    const slot = w / trendDays.length;
    const barW = Math.round(slot * 0.42);

    return (
      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          style={{ minWidth: 240, maxHeight: h }}
          role="group"
          aria-label="Seven day focus strip"
        >
          {trendDays.map((d, i) => {
            const bh = Math.max(d.min > 0 ? 3 : 2, Math.round((d.min / max) * plotH));
            const x = Math.round(i * slot + (slot - barW) / 2);
            const y = padT + plotH - bh;
            const fill =
              i === todayDayIndex
                ? "var(--signal)"
                : d.min > 0
                  ? "var(--pigment)"
                  : "var(--active)";
            const tip = `${d.day} ${formatDuration(d.min)}`;
            return (
              <g key={d.day} tabIndex={0} role="img" aria-label={tip} data-tip={tip}>
                <rect x={x} y={padT} width={barW} height={plotH} fill="transparent" />
                <rect x={x} y={y} width={barW} height={bh} rx={2} fill={fill} />
                <text
                  x={Math.round(i * slot + slot / 2)}
                  y={h - 4}
                  textAnchor="middle"
                  fill="var(--fg-subtle)"
                  fontSize="11"
                  fontFamily="IBM Plex Sans, system-ui, sans-serif"
                >
                  {d.day}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  return (
    <div className="ext-frame">
      <div ref={liveRegionRef} className="sr-only" role="status" aria-live="polite" />

      <nav className="ext-nav" aria-label="Extension navigation">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="nav-link"
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={() => switchTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="ext-body">
        {activeTab === "focus" && (
          <section className="zen-focus" aria-label="Focus timer">
            <div className="zen-state">{state.timerState === "BREAK" ? "Break" : "Flow"}</div>
            <div className="zen-clock">{formatClock(effectiveTime)}</div>

            <div className="popover-anchor" ref={popoverRef}>
              <button
                type="button"
                className={`text-link${attachedTask ? "" : " is-subtle"}`}
                aria-expanded={taskMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setTaskMenuOpen((open) => !open)}
              >
                <span className="truncate" style={{ maxWidth: 260 }}>
                  {attachedTask ? attachedTask.text : "Attach task"}
                </span>
              </button>
              {taskMenuOpen && (
                <div className="overlay popover-menu" role="listbox" aria-label="Attach task">
                  <button
                    type="button"
                    role="option"
                    aria-selected={!state.selectedTaskId}
                    className={`menu-item${!state.selectedTaskId ? " is-active" : ""}`}
                    onClick={() => {
                      updateState({ selectedTaskId: null });
                      setTaskMenuOpen(false);
                    }}
                  >
                    <span>No task</span>
                  </button>
                  {openTasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      role="option"
                      aria-selected={task.id === state.selectedTaskId}
                      className={`menu-item${task.id === state.selectedTaskId ? " is-active" : ""}`}
                      onClick={() => {
                        updateState({ selectedTaskId: task.id });
                        setTaskMenuOpen(false);
                      }}
                    >
                      <span className="truncate">{task.text}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="zen-actions">
              <button type="button" className="btn-primary" onClick={handleToggleTimer}>
                {state.isActive ? "Pause" : "Start"}
              </button>
              {hasElapsed && (
                <>
                  <button type="button" className="text-link" onClick={handleResetTimer}>
                    Reset
                  </button>
                  <button type="button" className="text-link" onClick={handleDoneSession}>
                    Done
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {activeTab === "tasks" && (
          <section className="col-compact" aria-label="Tasks">
            <form className="add-row" onSubmit={handleAddTask}>
              <input
                className="line-input"
                type="text"
                placeholder="Add a task"
                aria-label="Add a task"
                value={newTask}
                onChange={(ev) => setNewTask(ev.target.value)}
              />
              <button type="submit" className="text-link" style={{ flexShrink: 0 }}>
                Add
              </button>
            </form>
            <div>
              {openTasks.length > 0 ? (
                openTasks.map(renderTaskRow)
              ) : (
                <div className="subtle" style={{ padding: "20px 0", fontSize: 13 }}>
                  No active tasks
                </div>
              )}
            </div>
            {completedTasks.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <button
                  type="button"
                  className="text-link is-subtle"
                  aria-expanded={showCompleted}
                  onClick={() => setShowCompleted((show) => !show)}
                >
                  {showCompleted ? "Hide completed" : "Show completed"}
                </button>
                {showCompleted && <div style={{ marginTop: 8 }}>{completedTasks.map(renderTaskRow)}</div>}
              </div>
            )}
          </section>
        )}

        {activeTab === "shield" && (
          <section className="col-compact" aria-label="Focus Shield">
            <div className="setting-row" style={{ paddingTop: 0, marginBottom: 20 }}>
              <span className="setting-label">Focus Shield</span>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={state.shield.enabled}
                aria-label="Toggle Focus Shield"
                onClick={() =>
                  updateState({
                    shield: {
                      ...state.shield,
                      enabled: !state.shield.enabled,
                    },
                  })
                }
              />
            </div>
            <form className="add-row" onSubmit={handleAddRule}>
              <input
                className="line-input mono"
                type="text"
                placeholder="Add site"
                aria-label="Add site"
                value={newRule}
                onChange={(ev) => setNewRule(ev.target.value)}
              />
              <button type="submit" className="text-link" style={{ flexShrink: 0 }}>
                Add
              </button>
            </form>
            <div>
              {state.shield.blockedSites.length > 0 ? (
                state.shield.blockedSites.map((site) => (
                  <div className="flat-row" key={site}>
                    <span className="mono truncate" style={{ fontSize: 13, color: "var(--fg-muted)" }}>
                      {site}
                    </span>
                    <button
                      type="button"
                      className="icon-btn row-del"
                      aria-label={`Remove ${site}`}
                      onClick={() => handleRemoveRule(site)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                ))
              ) : (
                <div className="subtle" style={{ padding: "20px 0", fontSize: 13 }}>
                  No blocked items
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === "stats" && (
          <section className="col-compact" aria-label="Stats">
            <div className="stats-summary">
              <div>
                <div className="stat-num">{formatDuration(todayMinutes)}</div>
                <div className="stat-label">Today</div>
              </div>
              <div>
                <div className="stat-num">
                  {state.stats.streakDays} {state.stats.streakDays === 1 ? "day" : "days"}
                </div>
                <div className="stat-label">Streak</div>
              </div>
            </div>
            <div className="stats-block">{renderTrendStrip()}</div>
            <div className="stats-block">
              <AnnualHeatmap
                sessions={state.sessions}
                liveElapsed={liveFlowElapsed}
                onHideTip={() => setTooltip(null)}
              />
            </div>
          </section>
        )}

        {activeTab === "settings" && (
          <section className="col-compact" aria-label="Settings">
            <div className="setting-row">
              <span className="setting-label">Break ratio</span>
              <div className="ratio-group" role="group" aria-label="Break ratio">
                {BREAK_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    className="ratio-btn"
                    aria-pressed={state.timerSettings.breakRatio === ratio}
                    onClick={() =>
                      updateState({
                        timerSettings: {
                          ...state.timerSettings,
                          breakRatio: ratio,
                        },
                      })
                    }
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
                aria-checked={state.timerSettings.autoStartBreak}
                aria-label="Auto-start break"
                onClick={() =>
                  updateState({
                    timerSettings: {
                      ...state.timerSettings,
                      autoStartBreak: !state.timerSettings.autoStartBreak,
                    },
                  })
                }
              />
            </div>
            <div className="setting-row">
              <span className="setting-label">Auto-start flow</span>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={state.timerSettings.autoStartTimer}
                aria-label="Auto-start flow"
                onClick={() =>
                  updateState({
                    timerSettings: {
                      ...state.timerSettings,
                      autoStartTimer: !state.timerSettings.autoStartTimer,
                    },
                  })
                }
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
          </section>
        )}
      </main>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {tooltip && (
        <div
          className="tooltip"
          style={{ left: tooltip.left, top: tooltip.top }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}
