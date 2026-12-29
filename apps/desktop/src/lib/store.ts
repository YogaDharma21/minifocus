import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BreakRatio, Session, TaskItem, TimerState } from "@minifocus/types";
import {
  DEFAULT_SHIELD_CONFIG,
  ShieldConfig,
  ShieldViolation,
  classifyShieldEntry,
  normalizeAppName,
  normalizeSite,
} from "./shield";
import { electron } from "./electron";

export type ViewType = "FOCUS" | "TASKS" | "JOURNAL" | "SHIELD" | "SETTINGS";

const VALID_VIEWS: ViewType[] = ["FOCUS", "TASKS", "JOURNAL", "SHIELD", "SETTINGS"];
const VALID_RATIOS: BreakRatio[] = ["1/5", "1/4", "1/3"];

function sanitizeTasks(rawTasks: unknown): TaskItem[] {
  if (!Array.isArray(rawTasks)) return [];
  return rawTasks
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).id === "string" &&
        typeof (item as Record<string, unknown>).text === "string",
    )
    .map((item) => {
      const task: TaskItem = {
        id: item.id as string,
        text: item.text as string,
        completed: Boolean(item.completed),
      };
      if (typeof item.completedAt === "string") {
        task.completedAt = item.completedAt;
      }
      return task;
    });
}

function sanitizeSessions(rawSessions: unknown): Session[] {
  if (!Array.isArray(rawSessions)) return [];
  return rawSessions
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).id === "string" &&
        typeof (item as Record<string, unknown>).date === "string",
    )
    .map((item) => {
      const session: Session = {
        id: item.id as string,
        date: item.date as string,
        duration: typeof item.duration === "number" && Number.isFinite(item.duration) ? Math.max(0, item.duration) : 0,
        mode: typeof item.mode === "string" ? item.mode : "STOPWATCH",
      };
      if (typeof item.taskId === "string") session.taskId = item.taskId;
      if (typeof item.taskName === "string") session.taskName = item.taskName;
      return session;
    });
}

function sanitizeStringList(rawList: unknown, normalize: (v: string) => string, fallback: string[]): string[] {
  if (!Array.isArray(rawList)) return [...fallback];
  const out: string[] = [];
  for (const item of rawList) {
    if (typeof item !== "string") continue;
    const clean = normalize(item);
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}

export interface DesktopState {
  currentView: ViewType;
  setView: (view: ViewType) => void;
  isMiniMode: boolean;
  setMiniMode: (mini: boolean) => void;

  timerState: TimerState;
  timeLeft: number;
  flowTimeElapsed: number;
  timerAnchorTimestamp: number | null;
  targetEndTime: number | null;
  isActive: boolean;
  sessionStartTime: string | null;
  autoStartBreak: boolean;
  autoStartFlow: boolean;
  breakRatio: BreakRatio;

  setTimeLeft: (time: number | ((prev: number) => number)) => void;
  setFlowTimeElapsed: (time: number | ((prev: number) => number)) => void;
  setTimerState: (state: TimerState) => void;
  setIsActive: (active: boolean) => void;
  setSessionStartTime: (time: string | null) => void;
  setTimerAnchorTimestamp: (ts: number | null) => void;
  setTargetEndTime: (ts: number | null) => void;
  setAutoStartBreak: (enabled: boolean) => void;
  setAutoStartFlow: (enabled: boolean) => void;
  setBreakRatio: (ratio: BreakRatio) => void;

  tasks: TaskItem[];
  selectedTaskId: string | null;
  addTask: (text: string) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  setSelectedTaskId: (id: string | null) => void;

  sessions: Session[];
  addSession: (session: Session) => void;

  shield: ShieldConfig;
  setShieldEnabled: (enabled: boolean) => void;
  addShieldRule: (raw: string) => { kind: "app" | "site"; value: string } | null;
  addBlockedSite: (site: string) => void;
  removeBlockedSite: (site: string) => void;
  addBlockedApp: (app: string) => void;
  removeBlockedApp: (app: string) => void;

  shieldViolations: ShieldViolation[];
  pushShieldViolation: (violation: ShieldViolation) => void;
  resolveShieldViolation: (kind: ShieldViolation["kind"], match: string) => void;
  dismissShieldViolations: () => void;

  resetAllData: () => void;
}

export const useDesktopStore = create<DesktopState>()(
  persist(
    (set) => ({
      currentView: "FOCUS",
      setView: (view) => set({ currentView: view }),
      isMiniMode: false,
      setMiniMode: (mini) => {
        set({ isMiniMode: mini });
        electron.setMiniMode(mini);
      },

      timerState: "FLOW",
      timeLeft: 0,
      flowTimeElapsed: 0,
      timerAnchorTimestamp: null,
      targetEndTime: null,
      isActive: false,
      sessionStartTime: null,
      autoStartBreak: true,
      autoStartFlow: false,
      breakRatio: "1/5",

      setTimeLeft: (timeOrFn) =>
        set((state) => ({
          timeLeft: typeof timeOrFn === "function" ? timeOrFn(state.timeLeft) : timeOrFn,
        })),
      setFlowTimeElapsed: (timeOrFn) =>
        set((state) => ({
          flowTimeElapsed:
            typeof timeOrFn === "function" ? timeOrFn(state.flowTimeElapsed) : timeOrFn,
        })),
      setTimerState: (timerState) => set({ timerState }),
      setIsActive: (active) =>
        set((state) => {
          const now = Date.now();
          if (active) {
            if (state.timerState === "BREAK") {
              return {
                isActive: true,
                targetEndTime: now + Math.max(0, state.timeLeft) * 1000,
                timerAnchorTimestamp: null,
                sessionStartTime: state.sessionStartTime ?? new Date(now).toISOString(),
              };
            }
            return {
              isActive: true,
              timerAnchorTimestamp: now - Math.max(0, state.flowTimeElapsed) * 1000,
              targetEndTime: null,
              sessionStartTime: state.sessionStartTime ?? new Date(now).toISOString(),
            };
          }
          const nextFlow =
            state.timerState === "FLOW" && state.timerAnchorTimestamp
              ? Math.max(0, Math.floor((now - state.timerAnchorTimestamp) / 1000))
              : state.flowTimeElapsed;
          const nextLeft =
            state.timerState === "BREAK" && state.targetEndTime
              ? Math.max(0, Math.round((state.targetEndTime - now) / 1000))
              : state.timeLeft;
          return {
            isActive: false,
            flowTimeElapsed: nextFlow,
            timeLeft: nextLeft,
            timerAnchorTimestamp: null,
            targetEndTime: null,
          };
        }),
      setSessionStartTime: (time) => set({ sessionStartTime: time }),
      setTimerAnchorTimestamp: (ts) => set({ timerAnchorTimestamp: ts }),
      setTargetEndTime: (ts) => set({ targetEndTime: ts }),
      setAutoStartBreak: (enabled) => set({ autoStartBreak: enabled }),
      setAutoStartFlow: (enabled) => set({ autoStartFlow: enabled }),
      setBreakRatio: (ratio) => set({ breakRatio: ratio }),

      tasks: [],
      selectedTaskId: null,
      addTask: (text) => {
        const clean = text.trim();
        if (!clean) return;
        set((state) => ({
          tasks: [
            {
              id: crypto.randomUUID(),
              text: clean,
              completed: false,
            },
            ...state.tasks,
          ],
        }));
      },
      toggleTask: (id) =>
        set((state) => {
          let shouldClearSelected = false;
          const tasks = state.tasks.map((task) => {
            if (task.id !== id) return task;
            const nextCompleted = !task.completed;
            if (nextCompleted && state.selectedTaskId === id) {
              shouldClearSelected = true;
            }
            const updated: TaskItem = {
              id: task.id,
              text: task.text,
              completed: nextCompleted,
            };
            if (nextCompleted) {
              updated.completedAt = task.completedAt || new Date().toISOString();
            }
            return updated;
          });
          return {
            tasks,
            selectedTaskId: shouldClearSelected ? null : state.selectedTaskId,
          };
        }),
      deleteTask: (id) =>
        set((state) => ({
          tasks: state.tasks.filter((task) => task.id !== id),
          selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
        })),
      setSelectedTaskId: (id) => set({ selectedTaskId: id }),

      sessions: [],
      addSession: (session) =>
        set((state) => ({ sessions: [...state.sessions, session] })),

      shield: {
        enabled: DEFAULT_SHIELD_CONFIG.enabled,
        blockedSites: [...DEFAULT_SHIELD_CONFIG.blockedSites],
        blockedApps: [...DEFAULT_SHIELD_CONFIG.blockedApps],
      },
      setShieldEnabled: (enabled) =>
        set((state) => ({ shield: { ...state.shield, enabled } })),
      addShieldRule: (raw) => {
        const classified = classifyShieldEntry(raw);
        if (!classified) return null;
        if (classified.kind === "app") {
          set((state) => {
            if (state.shield.blockedApps.includes(classified.value)) return state;
            return {
              shield: {
                ...state.shield,
                blockedApps: [...state.shield.blockedApps, classified.value],
              },
            };
          });
        } else {
          set((state) => {
            if (state.shield.blockedSites.includes(classified.value)) return state;
            return {
              shield: {
                ...state.shield,
                blockedSites: [...state.shield.blockedSites, classified.value],
              },
            };
          });
        }
        return classified;
      },
      addBlockedSite: (site) => {
        const clean = normalizeSite(site);
        if (!clean) return;
        set((state) => {
          if (state.shield.blockedSites.includes(clean)) return state;
          return {
            shield: {
              ...state.shield,
              blockedSites: [...state.shield.blockedSites, clean],
            },
          };
        });
      },
      removeBlockedSite: (site) =>
        set((state) => ({
          shield: {
            ...state.shield,
            blockedSites: state.shield.blockedSites.filter((s) => s !== site),
          },
        })),
      addBlockedApp: (app) => {
        const clean = normalizeAppName(app);
        if (!clean) return;
        set((state) => {
          if (state.shield.blockedApps.includes(clean)) return state;
          return {
            shield: {
              ...state.shield,
              blockedApps: [...state.shield.blockedApps, clean],
            },
          };
        });
      },
      removeBlockedApp: (app) =>
        set((state) => ({
          shield: {
            ...state.shield,
            blockedApps: state.shield.blockedApps.filter((a) => a !== app),
          },
        })),

      shieldViolations: [],
      pushShieldViolation: (violation) =>
        set((state) => {
          const last = state.shieldViolations[state.shieldViolations.length - 1];
          if (
            last &&
            last.kind === violation.kind &&
            last.match === violation.match &&
            Date.now() - new Date(last.timestamp).getTime() < 5000
          ) {
            return state;
          }
          return {
            shieldViolations: [...state.shieldViolations.slice(-9), violation],
          };
        }),
      resolveShieldViolation: (kind, match) =>
        set((state) => ({
          shieldViolations: state.shieldViolations.filter(
            (v) => !(v.kind === kind && v.match === match),
          ),
        })),
      dismissShieldViolations: () => set({ shieldViolations: [] }),

      resetAllData: () =>
        set({
          tasks: [],
          sessions: [],
          selectedTaskId: null,
          timeLeft: 0,
          flowTimeElapsed: 0,
          timerAnchorTimestamp: null,
          targetEndTime: null,
          isActive: false,
          timerState: "FLOW",
          sessionStartTime: null,
          shieldViolations: [],
        }),
    }),
    {
      name: "focus-desktop-storage-v2",
      version: 2,
      migrate: (persistedState: unknown) => {
        const raw = (persistedState ?? {}) as Record<string, unknown>;
        const storedShield =
          raw.shield && typeof raw.shield === "object"
            ? (raw.shield as Record<string, unknown>)
            : {};
        const tasks = sanitizeTasks(raw.tasks);
        const rawSelected = typeof raw.selectedTaskId === "string" ? raw.selectedTaskId : null;
        const selectedTaskId =
          rawSelected && tasks.some((t) => t.id === rawSelected && !t.completed)
            ? rawSelected
            : null;
        const ratio = VALID_RATIOS.includes(raw.breakRatio as BreakRatio)
          ? (raw.breakRatio as BreakRatio)
          : "1/5";
        const currentView = VALID_VIEWS.includes(raw.currentView as ViewType)
          ? (raw.currentView as ViewType)
          : "FOCUS";
        const timerState: TimerState = raw.timerState === "BREAK" ? "BREAK" : "FLOW";
        const flowTimeElapsed =
          typeof raw.flowTimeElapsed === "number" && Number.isFinite(raw.flowTimeElapsed)
            ? Math.max(0, Math.floor(raw.flowTimeElapsed))
            : 0;
        const timeLeft =
          typeof raw.timeLeft === "number" && Number.isFinite(raw.timeLeft)
            ? Math.max(0, Math.floor(raw.timeLeft))
            : 0;

        return {
          currentView,
          timerState,
          timeLeft,
          flowTimeElapsed,
          timerAnchorTimestamp:
            typeof raw.timerAnchorTimestamp === "number" && Number.isFinite(raw.timerAnchorTimestamp)
              ? raw.timerAnchorTimestamp
              : null,
          targetEndTime:
            typeof raw.targetEndTime === "number" && Number.isFinite(raw.targetEndTime)
              ? raw.targetEndTime
              : null,
          isActive: Boolean(raw.isActive),
          sessionStartTime:
            typeof raw.sessionStartTime === "string" ? raw.sessionStartTime : null,
          autoStartBreak:
            typeof raw.autoStartBreak === "boolean" ? raw.autoStartBreak : true,
          autoStartFlow:
            typeof raw.autoStartFlow === "boolean" ? raw.autoStartFlow : false,
          breakRatio: ratio,
          tasks,
          selectedTaskId,
          sessions: sanitizeSessions(raw.sessions),
          shield: {
            enabled:
              typeof storedShield.enabled === "boolean"
                ? storedShield.enabled
                : DEFAULT_SHIELD_CONFIG.enabled,
            blockedSites: sanitizeStringList(
              storedShield.blockedSites,
              normalizeSite,
              DEFAULT_SHIELD_CONFIG.blockedSites,
            ),
            blockedApps: sanitizeStringList(
              storedShield.blockedApps,
              normalizeAppName,
              DEFAULT_SHIELD_CONFIG.blockedApps,
            ),
          },
        };
      },
      partialize: (state) => ({
        currentView: state.currentView,
        timerState: state.timerState,
        timeLeft: state.timeLeft,
        flowTimeElapsed: state.flowTimeElapsed,
        timerAnchorTimestamp: state.timerAnchorTimestamp,
        targetEndTime: state.targetEndTime,
        isActive: state.isActive,
        sessionStartTime: state.sessionStartTime,
        autoStartBreak: state.autoStartBreak,
        autoStartFlow: state.autoStartFlow,
        breakRatio: state.breakRatio,
        tasks: state.tasks,
        selectedTaskId: state.selectedTaskId,
        sessions: state.sessions,
        shield: {
          enabled: state.shield.enabled,
          blockedSites: state.shield.blockedSites,
          blockedApps: state.shield.blockedApps,
        },
      }),
    },
  ),
);
