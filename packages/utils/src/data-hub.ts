export interface SessionRecord {
  id: string;
  date: string;
  duration: number;
  mode?: string;
  taskId?: string;
  taskName?: string;
}

export interface BackupPayload {
  version?: number;
  exportedAt?: string;
  sessions?: SessionRecord[];
  [key: string]: unknown;
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function validateBackupJson(raw: string): {
  isValid: boolean;
  error?: string;
  data?: Record<string, unknown>;
} {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { isValid: false, error: "Backup file is not a valid JSON object." };
    }

    const state =
      parsed.state && typeof parsed.state === "object" && !Array.isArray(parsed.state)
        ? (parsed.state as Record<string, unknown>)
        : (parsed as Record<string, unknown>);

    const hasSessions = Array.isArray(state.sessions);
    const hasTasks = Array.isArray(state.tasks);

    if (!hasSessions && !hasTasks) {
      return {
        isValid: false,
        error: "Backup file contains no sessions or tasks.",
      };
    }

    return { isValid: true, data: state };
  } catch {
    return { isValid: false, error: "Failed to parse JSON file." };
  }
}
