import { toDateKey } from "@minifocus/utils";
import type { Session } from "@minifocus/types";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

export function sessionDateKey(dateStr?: string): string {
  if (!dateStr) return "";
  if (!dateStr.includes("T") && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return toDateKey(d);
}

export function computeDailyMinutes(
  sessions: Session[],
  liveElapsedSeconds = 0,
  anchorDate: Date = new Date(),
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const s of sessions) {
    if (!s || !s.date) continue;
    const key = sessionDateKey(s.date);
    if (!key) continue;
    map[key] = (map[key] || 0) + Math.round((s.duration || 0) / 60);
  }
  if (liveElapsedSeconds > 0) {
    const todayKey = toDateKey(anchorDate);
    map[todayKey] = (map[todayKey] || 0) + Math.round(liveElapsedSeconds / 60);
  }
  return map;
}

export function computeTodayMinutes(
  sessions: Session[],
  liveElapsedSeconds = 0,
  anchorDate: Date = new Date(),
): number {
  const todayKey = toDateKey(anchorDate);
  const map = computeDailyMinutes(sessions, liveElapsedSeconds, anchorDate);
  return map[todayKey] || 0;
}

export function computeStreakDays(
  sessions: Session[],
  liveElapsedSeconds = 0,
  anchorDate: Date = new Date(),
): number {
  const map = computeDailyMinutes(sessions, liveElapsedSeconds, anchorDate);
  const activeKeys = new Set(
    Object.entries(map)
      .filter(([, min]) => min > 0)
      .map(([key]) => key),
  );
  if (activeKeys.size === 0) return 0;

  const cursor = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate(),
  );
  const todayKey = toDateKey(cursor);
  if (!activeKeys.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeKeys.has(toDateKey(cursor))) return 0;
  }

  let streak = 0;
  while (activeKeys.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeLastSevenDays(
  dailyMinutes: Record<string, number>,
  anchorDate: Date = new Date(),
): { day: string; dateKey: string; min: number }[] {
  const result: { day: string; dateKey: string; min: number }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - offset,
    );
    const key = toDateKey(d);
    result.push({
      day: DAY_LABELS[d.getDay()],
      dateKey: key,
      min: dailyMinutes[key] || 0,
    });
  }
  return result;
}
