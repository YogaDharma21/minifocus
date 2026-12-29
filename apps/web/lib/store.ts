import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BreakRatio, Session, TaskItem, TimerState, ViewType } from "@minifocus/types";

export type { BreakRatio, Session, TaskItem, TimerState, ViewType };
export type WebViewType = Exclude<ViewType, "shield">;

interface PersistedSlice {
  currentView: WebViewType;
  timerState: TimerState;
  timeLeft: number;
  isActive: boolean;
  autoStartBreak: boolean;
  autoStartFlow: boolean;
  breakRatio: BreakRatio;
  tasks: TaskItem[];
  selectedTaskId: string | null;
  sessions: Session[];
}

interface AppState extends PersistedSlice {
  setView: (view: WebViewType) => void;
  setTimerState: (state: TimerState) => void;
  setTimeLeft: (time: number | ((prev: number) => number)) => void;
  setIsActive: (active: boolean) => void;
  setAutoStartBreak: (enabled: boolean) => void;
  setAutoStartFlow: (enabled: boolean) => void;
  setBreakRatio: (ratio: BreakRatio) => void;
  addTask: (text: string) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  setSelectedTaskId: (id: string | null) => void;
  addSession: (session: Session) => void;
  resetAllData: () => void;
}

const DEFAULT_STATE: PersistedSlice = {
  currentView: "focus",
  timerState: "FLOW",
  timeLeft: 0,
  isActive: false,
  autoStartBreak: true,
  autoStartFlow: false,
  breakRatio: "1/5",
  tasks: [],
  selectedTaskId: null,
  sessions: [],
};

function sanitizeView(raw: unknown): WebViewType {
  if (typeof raw !== "string") return "focus";
  const normalized = raw.toLowerCase();
  if (normalized === "tasks") return "tasks";
  if (normalized === "stats" || normalized === "journal") return "stats";
  if (normalized === "settings") return "settings";
  return "focus";
}

function sanitizeTimerState(raw: unknown): TimerState {
  return raw === "BREAK" ? "BREAK" : "FLOW";
}

function sanitizeBreakRatio(raw: unknown): BreakRatio {
  if (raw === "1/4" || raw === "1/3" || raw === "1/5") return raw;
  return "1/5";
}

function sanitizeTasks(raw: unknown): TaskItem[] {
  if (!Array.isArray(raw)) return [];
  const next: TaskItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (typeof candidate.id !== "string" || typeof candidate.text !== "string") continue;
    const trimmed = candidate.text.trim();
    if (!trimmed) continue;
    const task: TaskItem = {
      id: candidate.id,
      text: trimmed,
      completed: Boolean(candidate.completed),
    };
    if (task.completed && typeof candidate.completedAt === "string") {
      task.completedAt = candidate.completedAt;
    }
    next.push(task);
  }
  return next;
}

function sanitizeSessions(raw: unknown): Session[] {
  if (!Array.isArray(raw)) return [];
  const next: Session[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.duration !== "number" ||
      !Number.isFinite(candidate.duration) ||
      candidate.duration < 0
    ) {
      continue;
    }
    let date = "";
    if (typeof candidate.date === "string" && candidate.date) {
      date = candidate.date;
    } else if (
      typeof candidate.timestamp === "number" &&
      Number.isFinite(candidate.timestamp)
    ) {
      const parsed = new Date(candidate.timestamp);
      if (!Number.isNaN(parsed.getTime())) {
        date = parsed.toISOString();
      }
    }
    if (!date) continue;
    const session: Session = {
      id: candidate.id,
      date,
      duration: candidate.duration,
      mode: typeof candidate.mode === "string" ? candidate.mode : "FLOW",
    };
    if (typeof candidate.taskId === "string") {
      session.taskId = candidate.taskId;
    }
    if (typeof candidate.taskName === "string") {
      session.taskName = candidate.taskName;
    }
    next.push(session);
  }
  return next;
}

function sanitizePersistedState(raw: unknown): PersistedSlice {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_STATE };
  const input = raw as Record<string, unknown>;
  const tasks = sanitizeTasks(input.tasks);
  const selectedId =
    typeof input.selectedTaskId === "string" &&
    tasks.some((task) => task.id === input.selectedTaskId && !task.completed)
      ? input.selectedTaskId
      : null;

  return {
    currentView: sanitizeView(input.currentView),
    timerState: sanitizeTimerState(input.timerState),
    timeLeft:
      typeof input.timeLeft === "number" && Number.isFinite(input.timeLeft) && input.timeLeft >= 0
        ? Math.floor(input.timeLeft)
        : 0,
    isActive: Boolean(input.isActive),
    autoStartBreak:
      typeof input.autoStartBreak === "boolean" ? input.autoStartBreak : true,
    autoStartFlow:
      typeof input.autoStartFlow === "boolean" ? input.autoStartFlow : false,
    breakRatio: sanitizeBreakRatio(input.breakRatio),
    tasks,
    selectedTaskId: selectedId,
    sessions: sanitizeSessions(input.sessions),
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      ...DEFAULT_STATE,

      setView: (view) => set({ currentView: view }),
      setTimerState: (timerState) => set({ timerState }),
      setTimeLeft: (timeOrFn) =>
        set((state) => ({
          timeLeft:
            typeof timeOrFn === "function" ? timeOrFn(state.timeLeft) : timeOrFn,
        })),
      setIsActive: (isActive) => set({ isActive }),
      setAutoStartBreak: (autoStartBreak) => set({ autoStartBreak }),
      setAutoStartFlow: (autoStartFlow) => set({ autoStartFlow }),
      setBreakRatio: (breakRatio) => set({ breakRatio }),

      addTask: (text) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        set((state) => ({
          tasks: [
            {
              id: crypto.randomUUID(),
              text: trimmed,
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

      addSession: (session) =>
        set((state) => ({
          sessions: [...state.sessions, session],
        })),

      resetAllData: () => {
        useAppStore.persist.clearStorage();
        set({ ...DEFAULT_STATE });
      },
    }),
    {
      name: "focus-app-storage-v2",
      version: 2,
      migrate: (persistedState) => sanitizePersistedState(persistedState),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...sanitizePersistedState(persistedState),
      }),
      partialize: (state): PersistedSlice => ({
        currentView: state.currentView,
        timerState: state.timerState,
        timeLeft: state.timeLeft,
        isActive: state.isActive,
        autoStartBreak: state.autoStartBreak,
        autoStartFlow: state.autoStartFlow,
        breakRatio: state.breakRatio,
        tasks: state.tasks,
        selectedTaskId: state.selectedTaskId,
        sessions: state.sessions,
      }),
    },
  ),
);
