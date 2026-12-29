import { AppStateData, BreakRatio, Session, TaskItem } from "../types";

export const STORAGE_KEY = "focus_extension_state_v6";

export const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const VALID_RATIOS: readonly BreakRatio[] = ["1/5", "1/4", "1/3"];

export const DEFAULT_BLOCKED_SITES = [
  "facebook.com",
  "twitter.com",
  "x.com",
  "instagram.com",
  "reddit.com",
  "tiktok.com",
  "youtube.com",
];

function createEmptyWeeklyMinutes(): Record<string, number> {
  return {
    Sun: 0,
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
    Sat: 0,
  };
}

export const DEFAULT_STATE: AppStateData = {
  timerState: "FLOW",
  timeLeft: 0,
  isActive: false,
  timerAnchorTimestamp: null,
  targetEndTime: null,
  timerSettings: {
    autoStartBreak: true,
    autoStartTimer: false,
    breakRatio: "1/5",
  },
  tasks: [],
  selectedTaskId: null,
  sessions: [],
  shield: {
    enabled: true,
    blockedSites: [...DEFAULT_BLOCKED_SITES],
  },
  stats: {
    todayMinutes: 0,
    streakDays: 0,
    longestStreak: 0,
    weeklyMinutes: createEmptyWeeklyMinutes(),
  },
};

export function normalizeSite(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[?#]/)[0]
    .replace(/\/+$/, "");
  if (!cleaned) return "";
  const slashIndex = cleaned.indexOf("/");
  if (slashIndex === -1) {
    return cleaned.replace(/:\d*$/, "");
  }
  const host = cleaned.slice(0, slashIndex).replace(/:\d*$/, "");
  const path = cleaned.slice(slashIndex);
  return host ? `${host}${path}` : "";
}

export function getSafeHttpUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function isUrlBlocked(targetUrl: string, blockedSites: string[]): boolean {
  if (!targetUrl || !Array.isArray(blockedSites) || blockedSites.length === 0) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  return blockedSites.some((site) => {
    if (typeof site !== "string") return false;
    const cleanRule = normalizeSite(site);
    if (!cleanRule) return false;

    const slashIndex = cleanRule.indexOf("/");
    const cleanHost = slashIndex === -1 ? cleanRule : cleanRule.slice(0, slashIndex);
    if (!cleanHost) return false;

    const hostMatches = hostname === cleanHost || hostname.endsWith("." + cleanHost);
    if (!hostMatches) return false;

    if (slashIndex === -1) {
      return true;
    }

    const cleanPath = cleanRule.slice(slashIndex).replace(/\/+$/, "");
    if (!cleanPath) {
      return true;
    }

    return pathname === cleanPath || pathname.startsWith(cleanPath + "/");
  });
}

export function getWeeklyMinutesFromSessions(
  sessions: { date: string; duration: number }[] = []
): Record<string, number> {
  const weeklyMinutes = createEmptyWeeklyMinutes();
  const now = new Date();
  const sunday = new Date(now);
  sunday.setDate(now.getDate() - now.getDay());
  sunday.setHours(0, 0, 0, 0);

  const saturday = new Date(sunday);
  saturday.setDate(sunday.getDate() + 6);
  saturday.setHours(23, 59, 59, 999);

  for (const s of sessions || []) {
    if (!s || !s.date) continue;
    const sessionDate = new Date(s.date);
    if (isNaN(sessionDate.getTime())) continue;
    if (sessionDate >= sunday && sessionDate <= saturday) {
      const dayName = DAYS_OF_WEEK[sessionDate.getDay()];
      const mins = Math.round((s.duration || 0) / 60);
      weeklyMinutes[dayName] = (weeklyMinutes[dayName] || 0) + mins;
    }
  }

  return weeklyMinutes;
}

export function getTodayMinutesFromSessions(
  sessions: { date: string; duration: number }[] = []
): number {
  const now = new Date();
  return (sessions || []).reduce((acc, s) => {
    if (!s || !s.date) return acc;
    const sDate = new Date(s.date);
    if (isNaN(sDate.getTime())) return acc;
    const isToday =
      sDate.getFullYear() === now.getFullYear() &&
      sDate.getMonth() === now.getMonth() &&
      sDate.getDate() === now.getDate();
    return isToday ? acc + Math.round((s.duration || 0) / 60) : acc;
  }, 0);
}

export function calculateStreaksFromSessions(
  sessions: { date: string }[] = []
): { current: number; best: number } {
  if (!sessions || sessions.length === 0) return { current: 0, best: 0 };

  const dates = Array.from(
    new Set(
      sessions
        .filter((s) => s && s.date)
        .map((s) => {
          const d = new Date(s.date);
          if (isNaN(d.getTime())) return "";
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        })
        .filter(Boolean)
    )
  ).sort();

  if (dates.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let tempStreak = 1;

  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      tempStreak++;
      if (tempStreak > best) best = tempStreak;
    } else if (diffDays > 1) {
      tempStreak = 1;
    }
  }

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const yDate = new Date(now.getTime() - 86400000);
  const yesterday = `${yDate.getFullYear()}-${String(yDate.getMonth() + 1).padStart(2, "0")}-${String(yDate.getDate()).padStart(2, "0")}`;

  const lastDate = dates[dates.length - 1];
  const current = lastDate === today || lastDate === yesterday ? tempStreak : 0;

  return { current, best: Math.max(best, current) };
}

function sanitizeTasks(raw: unknown): TaskItem[] {
  if (!Array.isArray(raw)) return [];
  const tasks: TaskItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (typeof candidate.id !== "string" || typeof candidate.text !== "string") continue;
    const text = candidate.text.trim();
    if (!text) continue;
    const task: TaskItem = {
      id: candidate.id,
      text,
      completed: Boolean(candidate.completed),
    };
    if (typeof candidate.completedAt === "string" && candidate.completedAt) {
      task.completedAt = candidate.completedAt;
    }
    tasks.push(task);
  }
  return tasks;
}

function sanitizeSessions(raw: unknown): Session[] {
  if (!Array.isArray(raw)) return [];
  const sessions: Session[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (typeof candidate.id !== "string" || typeof candidate.date !== "string") continue;
    const duration =
      typeof candidate.duration === "number" && Number.isFinite(candidate.duration)
        ? Math.max(0, Math.round(candidate.duration))
        : 0;
    const mode = typeof candidate.mode === "string" && candidate.mode ? candidate.mode : "FLOW";
    const session: Session = {
      id: candidate.id,
      date: candidate.date,
      duration,
      mode,
    };
    if (typeof candidate.taskId === "string" && candidate.taskId) {
      session.taskId = candidate.taskId;
    }
    if (typeof candidate.taskName === "string" && candidate.taskName) {
      session.taskName = candidate.taskName;
    }
    sessions.push(session);
  }
  return sessions;
}

function sanitizeBlockedSites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_BLOCKED_SITES];
  const seen = new Set<string>();
  const sites: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = normalizeSite(item);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    sites.push(clean);
  }
  return sites;
}

/**
 * Safely migrates raw stored state into the minimal Zen AppStateData shape.
 * Unknown legacy keys are dropped cleanly without throwing.
 */
export function migrateState(rawInput: unknown): AppStateData {
  const raw =
    rawInput && typeof rawInput === "object"
      ? (rawInput as Record<string, unknown>)
      : {};

  const timerState = raw.timerState === "BREAK" ? "BREAK" : "FLOW";
  const isActive = Boolean(raw.isActive);
  const timeLeft =
    typeof raw.timeLeft === "number" && Number.isFinite(raw.timeLeft)
      ? Math.max(0, Math.round(raw.timeLeft))
      : 0;
  let timerAnchorTimestamp =
    typeof raw.timerAnchorTimestamp === "number" && Number.isFinite(raw.timerAnchorTimestamp)
      ? raw.timerAnchorTimestamp
      : null;
  let targetEndTime =
    typeof raw.targetEndTime === "number" && Number.isFinite(raw.targetEndTime)
      ? raw.targetEndTime
      : null;

  if (isActive) {
    if (timerState === "FLOW" && timerAnchorTimestamp === null) {
      timerAnchorTimestamp = Date.now() - timeLeft * 1000;
    } else if (timerState === "BREAK" && targetEndTime === null) {
      targetEndTime = Date.now() + timeLeft * 1000;
    }
  }

  const rawSettings =
    raw.timerSettings && typeof raw.timerSettings === "object"
      ? (raw.timerSettings as Record<string, unknown>)
      : {};
  const breakRatio = VALID_RATIOS.includes(rawSettings.breakRatio as BreakRatio)
    ? (rawSettings.breakRatio as BreakRatio)
    : "1/5";
  const autoStartBreak =
    typeof rawSettings.autoStartBreak === "boolean"
      ? rawSettings.autoStartBreak
      : DEFAULT_STATE.timerSettings.autoStartBreak;
  const autoStartTimer =
    typeof rawSettings.autoStartTimer === "boolean"
      ? rawSettings.autoStartTimer
      : typeof rawSettings.autoStartFlow === "boolean"
        ? rawSettings.autoStartFlow
        : DEFAULT_STATE.timerSettings.autoStartTimer;

  const rawShield =
    raw.shield && typeof raw.shield === "object"
      ? (raw.shield as Record<string, unknown>)
      : {};
  const shield = {
    enabled:
      typeof rawShield.enabled === "boolean"
        ? rawShield.enabled
        : DEFAULT_STATE.shield.enabled,
    blockedSites: sanitizeBlockedSites(rawShield.blockedSites),
  };

  const tasks = sanitizeTasks(raw.tasks);
  const selectedTaskId =
    typeof raw.selectedTaskId === "string" &&
    tasks.some((t) => t.id === raw.selectedTaskId && !t.completed)
      ? raw.selectedTaskId
      : null;
  const sessions = sanitizeSessions(raw.sessions);
  const weeklyMinutes = getWeeklyMinutesFromSessions(sessions);
  const todayMinutes = getTodayMinutesFromSessions(sessions);
  const streaks = calculateStreaksFromSessions(sessions);

  return {
    timerState,
    timeLeft,
    isActive,
    timerAnchorTimestamp,
    targetEndTime,
    timerSettings: {
      autoStartBreak,
      autoStartTimer,
      breakRatio,
    },
    tasks,
    selectedTaskId,
    sessions,
    shield,
    stats: {
      todayMinutes,
      streakDays: streaks.current,
      longestStreak: streaks.best,
      weeklyMinutes,
    },
  };
}

let cachedState: AppStateData | null = null;

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    if (result && result[STORAGE_KEY]) {
      cachedState = migrateState(result[STORAGE_KEY]);
    }
  });
}

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
      cachedState = migrateState(changes[STORAGE_KEY].newValue);
    }
  });
}

export function getCachedState(): AppStateData | null {
  return cachedState;
}

export function getEffectiveTimeLeft(state: AppStateData, now: number = Date.now()): number {
  if (!state.isActive) {
    return Math.max(0, state.timeLeft || 0);
  }

  if (state.timerState === "BREAK") {
    if (state.targetEndTime) {
      return Math.max(0, Math.round((state.targetEndTime - now) / 1000));
    }
    return Math.max(0, state.timeLeft || 0);
  }

  if (state.timerAnchorTimestamp) {
    return Math.max(0, Math.floor((now - state.timerAnchorTimestamp) / 1000));
  }

  return Math.max(0, state.timeLeft || 0);
}

export function isShieldEnforcing(state: AppStateData): boolean {
  return Boolean(state?.shield?.enabled && state.isActive && state.timerState === "FLOW");
}

export async function getStoredState(): Promise<AppStateData> {
  if (cachedState) {
    return cachedState;
  }

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        const fresh = result?.[STORAGE_KEY]
          ? migrateState(result[STORAGE_KEY])
          : migrateState(DEFAULT_STATE);
        cachedState = fresh;
        resolve(fresh);
      });
    });
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const fresh = migrateState(JSON.parse(raw));
      cachedState = fresh;
      return fresh;
    }
  } catch (e) {
    console.error("Failed reading localStorage", e);
  }
  const fallback = migrateState(DEFAULT_STATE);
  cachedState = fallback;
  return fallback;
}

export async function saveStoredState(updates: Partial<AppStateData>): Promise<AppStateData> {
  const current = cachedState || (await getStoredState());
  const nextState = migrateState({ ...current, ...updates });
  cachedState = nextState;

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: nextState }, () => {
        resolve(nextState);
      });
    });
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch (e) {
    console.error("Failed saving to localStorage", e);
  }
  return nextState;
}

export async function replaceStoredState(state: AppStateData): Promise<AppStateData> {
  const nextState = migrateState(state);
  cachedState = nextState;

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: nextState }, () => {
        resolve(nextState);
      });
    });
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch (e) {
    console.error("Failed saving to localStorage", e);
  }
  return nextState;
}

export async function exportFullBackup(): Promise<string> {
  const current = await getStoredState();
  const payload = {
    tasks: current.tasks,
    settings: {
      breakRatio: current.timerSettings.breakRatio,
      autoStartBreak: current.timerSettings.autoStartBreak,
      autoStartFlow: current.timerSettings.autoStartTimer,
    },
    shield: {
      enabled: current.shield.enabled,
      blockedSites: current.shield.blockedSites,
    },
    sessions: current.sessions,
    todayMinutes: getTodayMinutesFromSessions(current.sessions),
    streakDays: calculateStreaksFromSessions(current.sessions).current,
  };
  return JSON.stringify(payload, null, 2);
}

export function subscribeToStateChanges(callback: (newState: AppStateData) => void): () => void {
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    const listener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName === "local" && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
        const fresh = migrateState(changes[STORAGE_KEY].newValue);
        cachedState = fresh;
        callback(fresh);
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  const interval = setInterval(async () => {
    const state = await getStoredState();
    callback(state);
  }, 1000);

  return () => clearInterval(interval);
}
