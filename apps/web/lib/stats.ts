import type { Session } from "@minifocus/types";
import { toDateKey } from "@minifocus/utils";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export interface TrendDay {
  key: string;
  day: string;
  min: number;
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe}m`;
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hours}h` : `${hours}h ${rem}m`;
}

function sessionDateKey(raw?: string): string {
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return toDateKey(parsed);
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function buildDailySeconds(
  sessions: Session[],
  liveElapsed: number,
  anchorDate: Date = new Date(),
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const session of sessions) {
    if (!session || typeof session.duration !== "number" || session.duration <= 0) {
      continue;
    }
    const key = sessionDateKey(session.date);
    if (!key) continue;
    map[key] = (map[key] || 0) + session.duration;
  }
  if (liveElapsed > 0) {
    const todayKey = toDateKey(anchorDate);
    map[todayKey] = (map[todayKey] || 0) + liveElapsed;
  }
  return map;
}

export function getTodayMinutes(
  sessions: Session[],
  liveElapsed: number,
  anchorDate: Date = new Date(),
): number {
  const map = buildDailySeconds(sessions, liveElapsed, anchorDate);
  const todayKey = toDateKey(anchorDate);
  return Math.floor((map[todayKey] || 0) / 60);
}

export function getStreakDays(
  sessions: Session[],
  liveElapsed: number,
  anchorDate: Date = new Date(),
): number {
  const map = buildDailySeconds(sessions, liveElapsed, anchorDate);
  const activeKeys = Object.keys(map)
    .filter((key) => map[key] > 0)
    .sort();
  if (activeKeys.length === 0) return 0;

  const today = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate(),
  );
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const todayKey = toDateKey(today);
  const yesterdayKey = toDateKey(yesterday);
  const lastKey = activeKeys[activeKeys.length - 1];
  if (lastKey !== todayKey && lastKey !== yesterdayKey) return 0;

  let streak = 1;
  let prevDate = parseDateKey(lastKey);
  for (let i = activeKeys.length - 2; i >= 0; i -= 1) {
    const currDate = parseDateKey(activeKeys[i]);
    const diffMs = prevDate.getTime() - currDate.getTime();
    const diffDays = Math.round(diffMs / 86400000);
    if (diffDays === 1) {
      streak += 1;
      prevDate = currDate;
    } else if (diffDays > 1) {
      break;
    }
  }
  return streak;
}

export function getTrailingWeek(
  sessions: Session[],
  liveElapsed: number,
  anchorDate: Date = new Date(),
): TrendDay[] {
  const map = buildDailySeconds(sessions, liveElapsed, anchorDate);
  const days: TrendDay[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - offset,
    );
    const key = toDateKey(d);
    days.push({
      key,
      day: DAY_LABELS[d.getDay()],
      min: Math.floor((map[key] || 0) / 60),
    });
  }
  return days;
}
