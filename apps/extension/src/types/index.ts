import type { BreakRatio, Session, TaskItem, TimerState } from "@minifocus/types";

export type { BreakRatio, Session, TaskItem, TimerState };

export interface ShieldConfig {
  enabled: boolean;
  blockedSites: string[];
}

export interface TimerSettings {
  autoStartBreak: boolean;
  autoStartTimer: boolean;
  breakRatio: BreakRatio;
}

export interface FocusStats {
  todayMinutes: number;
  streakDays: number;
  longestStreak: number;
  weeklyMinutes: Record<string, number>;
}

/**
 * Active extension state persisted under focus_extension_state_v6.
 * Legacy fields removed in the zen redesign are ignored safely during migration.
 */
export interface AppStateData {
  timerState: TimerState;
  timeLeft: number;
  isActive: boolean;
  timerAnchorTimestamp: number | null;
  targetEndTime: number | null;
  timerSettings: TimerSettings;
  tasks: TaskItem[];
  selectedTaskId: string | null;
  sessions: Session[];
  shield: ShieldConfig;
  stats: FocusStats;
}
