export type TimerMode = "STOPWATCH" | "FLOW";
export type TimerState = "FLOW" | "BREAK";
export type BreakRatio = "1/5" | "1/4" | "1/3";
export type ViewType = "focus" | "tasks" | "stats" | "settings" | "shield";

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
  mode: TimerMode | string;
  taskId?: string;
  taskName?: string;
}

export interface ShieldConfig {
  enabled: boolean;
  blockedSites: string[];
  blockedApps?: string[];
}

export interface TimerSettings {
  autoStartBreak?: boolean;
  autoStartFlow?: boolean;
  breakRatio?: BreakRatio;
}
