import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { safeStorage } from './storage';
import {
  DEFAULT_SHIELD_CONFIG,
  classifyShieldRule,
  normalizeAppName,
  normalizeSite,
  type ShieldConfig,
} from './shield';

export type ViewType = 'FOCUS' | 'TASKS' | 'JOURNAL' | 'SHIELD' | 'SETTINGS';

export type BreakRatio = '1/5' | '1/4' | '1/3';

export interface TaskItem {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: string;
}

export interface Session {
  id: string;
  date: string;
  duration: number;
  mode: 'STOPWATCH';
  taskId?: string;
  taskName?: string;
}

const generateId = () => Date.now().toString(36) + Math.random().toString(36).substring(2, 9);

export function getBreakDivisor(ratio: BreakRatio): number {
  if (ratio === '1/3') return 3;
  if (ratio === '1/4') return 4;
  return 5;
}

export function getBreakSeconds(flowSeconds: number, ratio: BreakRatio): number {
  const safeFlow = Math.max(0, Math.floor(flowSeconds));
  return Math.floor(safeFlow / getBreakDivisor(ratio));
}

function isValidBreakRatio(value: unknown): value is BreakRatio {
  return value === '1/5' || value === '1/4' || value === '1/3';
}

function sanitizeTasks(raw: unknown): TaskItem[] {
  if (!Array.isArray(raw)) return [];
  const next: TaskItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === 'string' && record.id.trim() ? record.id : generateId();
    const text = typeof record.text === 'string' ? record.text.trim() : '';
    if (!text) continue;
    const completed = Boolean(record.completed);
    const completedAt =
      completed && typeof record.completedAt === 'string' ? record.completedAt : undefined;
    next.push({ id, text, completed, completedAt });
  }
  return next;
}

function sanitizeSessions(raw: unknown): Session[] {
  if (!Array.isArray(raw)) return [];
  const next: Session[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const date = typeof record.date === 'string' ? record.date : '';
    const duration = typeof record.duration === 'number' && Number.isFinite(record.duration)
      ? Math.max(0, record.duration)
      : 0;
    if (!date || duration <= 0) continue;
    next.push({
      id: typeof record.id === 'string' && record.id ? record.id : generateId(),
      date,
      duration,
      mode: 'STOPWATCH',
      taskId: typeof record.taskId === 'string' ? record.taskId : undefined,
      taskName: typeof record.taskName === 'string' ? record.taskName : undefined,
    });
  }
  return next;
}

function sanitizeShield(raw: unknown): ShieldConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      enabled: DEFAULT_SHIELD_CONFIG.enabled,
      blockedSites: [...DEFAULT_SHIELD_CONFIG.blockedSites],
      blockedApps: [...DEFAULT_SHIELD_CONFIG.blockedApps],
    };
  }
  const record = raw as Record<string, unknown>;
  const blockedSites = Array.isArray(record.blockedSites)
    ? Array.from(
        new Set(
          record.blockedSites
            .filter((x): x is string => typeof x === 'string')
            .map(normalizeSite)
            .filter(Boolean),
        ),
      )
    : [...DEFAULT_SHIELD_CONFIG.blockedSites];
  const blockedApps = Array.isArray(record.blockedApps)
    ? Array.from(
        new Set(
          record.blockedApps
            .filter((x): x is string => typeof x === 'string')
            .map(normalizeAppName)
            .filter(Boolean),
        ),
      )
    : [...DEFAULT_SHIELD_CONFIG.blockedApps];

  return {
    enabled: typeof record.enabled === 'boolean' ? record.enabled : DEFAULT_SHIELD_CONFIG.enabled,
    blockedSites,
    blockedApps,
  };
}

interface AppState {
  currentView: ViewType;
  setView: (view: ViewType) => void;

  timerMode: 'STOPWATCH';
  timerState: 'FLOW' | 'BREAK';
  timeLeft: number;
  isActive: boolean;
  sessionStartTime: string | null;
  breakRatio: BreakRatio;
  autoStartBreak: boolean;
  autoStartFlow: boolean;
  setTimerState: (state: 'FLOW' | 'BREAK') => void;
  setTimeLeft: (time: number | ((prev: number) => number)) => void;
  setIsActive: (active: boolean) => void;
  setSessionStartTime: (time: string | null) => void;
  setBreakRatio: (ratio: BreakRatio) => void;
  setAutoStartBreak: (enabled: boolean) => void;
  setAutoStartFlow: (enabled: boolean) => void;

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
  addBlockedSite: (site: string) => void;
  removeBlockedSite: (site: string) => void;
  addBlockedApp: (app: string) => void;
  removeBlockedApp: (app: string) => void;
  addShieldRule: (raw: string) => void;
  removeShieldRule: (value: string, kind: 'site' | 'app') => void;

  resetAllData: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      currentView: 'FOCUS',
      setView: (view) => set({ currentView: view }),

      timerMode: 'STOPWATCH',
      timerState: 'FLOW',
      timeLeft: 0,
      isActive: false,
      sessionStartTime: null,
      breakRatio: '1/5',
      autoStartBreak: true,
      autoStartFlow: false,
      setTimerState: (timerState) => set({ timerState }),
      setTimeLeft: (timeOrFn) =>
        set((state) => ({
          timeLeft: typeof timeOrFn === 'function' ? timeOrFn(state.timeLeft) : timeOrFn,
        })),
      setIsActive: (isActive) => set({ isActive }),
      setSessionStartTime: (sessionStartTime) => set({ sessionStartTime }),
      setBreakRatio: (breakRatio) => set({ breakRatio }),
      setAutoStartBreak: (autoStartBreak) => set({ autoStartBreak }),
      setAutoStartFlow: (autoStartFlow) => set({ autoStartFlow }),

      tasks: [],
      selectedTaskId: null,
      addTask: (text) =>
        set((state) => {
          const clean = text.trim();
          if (!clean) return state;
          return {
            tasks: [
              {
                id: generateId(),
                text: clean,
                completed: false,
              },
              ...(state.tasks || []),
            ],
          };
        }),
      toggleTask: (id) =>
        set((state) => {
          let shouldClearSelected = false;
          const tasks = (state.tasks || []).map((task) => {
            if (task.id !== id) return task;
            const nextCompleted = !task.completed;
            if (nextCompleted && state.selectedTaskId === id) {
              shouldClearSelected = true;
            }
            return {
              ...task,
              completed: nextCompleted,
              completedAt: nextCompleted
                ? task.completedAt || new Date().toISOString()
                : undefined,
            };
          });
          return {
            tasks,
            selectedTaskId: shouldClearSelected ? null : state.selectedTaskId,
          };
        }),
      deleteTask: (id) =>
        set((state) => ({
          tasks: (state.tasks || []).filter((task) => task.id !== id),
          selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
        })),
      setSelectedTaskId: (id) => set({ selectedTaskId: id }),

      sessions: [],
      addSession: (session) =>
        set((state) => ({
          sessions: [...(state.sessions || []), session],
        })),

      shield: {
        enabled: DEFAULT_SHIELD_CONFIG.enabled,
        blockedSites: [...DEFAULT_SHIELD_CONFIG.blockedSites],
        blockedApps: [...DEFAULT_SHIELD_CONFIG.blockedApps],
      },
      setShieldEnabled: (enabled) =>
        set((state) => ({ shield: { ...state.shield, enabled } })),
      addBlockedSite: (site) =>
        set((state) => {
          const clean = normalizeSite(site);
          if (!clean || state.shield.blockedSites.includes(clean)) return state;
          return {
            shield: {
              ...state.shield,
              blockedSites: [...state.shield.blockedSites, clean],
            },
          };
        }),
      removeBlockedSite: (site) =>
        set((state) => ({
          shield: {
            ...state.shield,
            blockedSites: state.shield.blockedSites.filter((item) => item !== site),
          },
        })),
      addBlockedApp: (app) =>
        set((state) => {
          const clean = normalizeAppName(app);
          if (!clean || state.shield.blockedApps.includes(clean)) return state;
          return {
            shield: {
              ...state.shield,
              blockedApps: [...state.shield.blockedApps, clean],
            },
          };
        }),
      removeBlockedApp: (app) =>
        set((state) => ({
          shield: {
            ...state.shield,
            blockedApps: state.shield.blockedApps.filter((item) => item !== app),
          },
        })),
      addShieldRule: (raw) =>
        set((state) => {
          const rule = classifyShieldRule(raw);
          if (!rule) return state;
          if (rule.kind === 'app') {
            if (state.shield.blockedApps.includes(rule.value)) return state;
            return {
              shield: {
                ...state.shield,
                blockedApps: [...state.shield.blockedApps, rule.value],
              },
            };
          }
          if (state.shield.blockedSites.includes(rule.value)) return state;
          return {
            shield: {
              ...state.shield,
              blockedSites: [...state.shield.blockedSites, rule.value],
            },
          };
        }),
      removeShieldRule: (value, kind) =>
        set((state) =>
          kind === 'app'
            ? {
                shield: {
                  ...state.shield,
                  blockedApps: state.shield.blockedApps.filter((item) => item !== value),
                },
              }
            : {
                shield: {
                  ...state.shield,
                  blockedSites: state.shield.blockedSites.filter((item) => item !== value),
                },
              },
        ),

      resetAllData: () =>
        set({
          tasks: [],
          selectedTaskId: null,
          sessions: [],
          timerMode: 'STOPWATCH',
          timerState: 'FLOW',
          timeLeft: 0,
          isActive: false,
          sessionStartTime: null,
        }),
    }),
    {
      name: 'focus-mobile-storage-v1',
      storage: createJSONStorage(() => safeStorage),
      version: 3,
      partialize: (state) => ({
        currentView: state.currentView,
        timerMode: state.timerMode,
        timerState: state.timerState,
        timeLeft: state.timeLeft,
        isActive: state.isActive,
        sessionStartTime: state.sessionStartTime,
        breakRatio: state.breakRatio,
        autoStartBreak: state.autoStartBreak,
        autoStartFlow: state.autoStartFlow,
        tasks: state.tasks,
        selectedTaskId: state.selectedTaskId,
        sessions: state.sessions,
        shield: state.shield,
      }),
      migrate: (persisted: unknown) => {
        const record =
          persisted && typeof persisted === 'object'
            ? (persisted as Record<string, unknown>)
            : {};

        const tasks = sanitizeTasks(record.tasks);
        const rawSelected = typeof record.selectedTaskId === 'string' ? record.selectedTaskId : null;
        const selectedTaskId = rawSelected && tasks.some((t) => t.id === rawSelected && !t.completed)
          ? rawSelected
          : null;

        const view = record.currentView;
        const currentView: ViewType =
          view === 'FOCUS' ||
          view === 'TASKS' ||
          view === 'JOURNAL' ||
          view === 'SHIELD' ||
          view === 'SETTINGS'
            ? view
            : 'FOCUS';

        const timerState = record.timerState === 'BREAK' ? 'BREAK' : 'FLOW';
        const timeLeft = typeof record.timeLeft === 'number' && Number.isFinite(record.timeLeft)
          ? Math.max(0, record.timeLeft)
          : 0;

        // Legacy audio, theme, subtask, priority, urlBlocking, allowedSites, and distractions keys are dropped here.
        return {
          currentView,
          timerMode: 'STOPWATCH',
          timerState,
          timeLeft,
          isActive: Boolean(record.isActive),
          sessionStartTime:
            typeof record.sessionStartTime === 'string' ? record.sessionStartTime : null,
          breakRatio: isValidBreakRatio(record.breakRatio) ? record.breakRatio : '1/5',
          autoStartBreak:
            typeof record.autoStartBreak === 'boolean' ? record.autoStartBreak : true,
          autoStartFlow:
            typeof record.autoStartFlow === 'boolean' ? record.autoStartFlow : false,
          tasks,
          selectedTaskId,
          sessions: sanitizeSessions(record.sessions),
          shield: sanitizeShield(record.shield),
        } as unknown as AppState;
      },
    },
  ),
);
