export interface ShieldConfig {
  enabled: boolean;
  blockedSites: string[];
  blockedApps: string[];
}

export interface ShieldViolation {
  kind: "app" | "site";
  match: string;
  process?: string;
  title?: string;
  timestamp: string;
}

export const DEFAULT_BLOCKED_SITES: string[] = [
  "facebook.com",
  "twitter.com",
  "x.com",
  "instagram.com",
  "reddit.com",
  "tiktok.com",
  "youtube.com",
];

export const DEFAULT_BLOCKED_APPS: string[] = [
  "discord.exe",
  "steam.exe",
  "epicgameslauncher.exe",
  "spotify.exe",
];

export const DEFAULT_SHIELD_CONFIG: ShieldConfig = {
  enabled: true,
  blockedSites: DEFAULT_BLOCKED_SITES,
  blockedApps: DEFAULT_BLOCKED_APPS,
};

// Strip scheme, www prefix, path, and port from a user entered domain.
export function normalizeSite(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/:?#]/)[0]
    .trim();
}

// Normalize a user entered app entry to a comparable exe name.
export function normalizeAppName(input: string): string {
  const clean = input.trim().toLowerCase();
  if (!clean) return "";
  const base = clean.split(/[/\\]/).pop() ?? clean;
  return base.includes(".") ? base : `${base}.exe`;
}

// Route exe entries and dotless names to blockedApps, domains to blockedSites.
export function classifyShieldEntry(
  raw: string,
): { kind: "app" | "site"; value: string } | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed.endsWith(".exe") || !trimmed.includes(".")) {
    const app = normalizeAppName(trimmed);
    return app ? { kind: "app", value: app } : null;
  }
  const site = normalizeSite(trimmed);
  return site ? { kind: "site", value: site } : null;
}

function extractHostname(target: string): string {
  try {
    return new URL(target).hostname.toLowerCase();
  } catch {
    try {
      return new URL(`https://${target}`).hostname.toLowerCase();
    } catch {
      return target.toLowerCase();
    }
  }
}

export function siteKeyword(site: string): string | null {
  const clean = normalizeSite(site);
  const labels = clean.split(".").filter(Boolean);
  if (labels.length < 2) return null;
  const name = labels[labels.length - 2];
  return name.length >= 4 ? name : null;
}

// Check whether a window title indicates a blocked site is visible.
export function titleMatchesBlockedSite(
  title: string,
  blockedSites: string[],
): string | null {
  if (!title) return null;
  const lowerTitle = title.toLowerCase();
  const hostname = extractHostname(title);

  for (const site of blockedSites) {
    const clean = normalizeSite(site);
    if (!clean) continue;
    if (hostname.includes(clean) || lowerTitle.includes(clean)) return clean;
    const keyword = siteKeyword(site);
    if (keyword !== null && lowerTitle.includes(keyword)) return clean;
  }
  return null;
}

// Check whether a running process image matches the blocked apps list.
export function matchBlockedApp(
  processImage: string,
  blockedApps: string[],
): string | null {
  const proc = processImage.trim().toLowerCase();
  if (!proc) return null;
  const procBase = proc.split(/[/\\]/).pop() ?? proc;
  const stripExe = (s: string) => s.replace(/\.exe$/, "");
  for (const entry of blockedApps) {
    const clean = entry.trim().toLowerCase();
    if (!clean) continue;
    const cleanBase = clean.split(/[/\\]/).pop() ?? clean;
    if (procBase === cleanBase || stripExe(procBase) === stripExe(cleanBase)) {
      return entry;
    }
  }
  return null;
}

// Shield only enforces while a Flow session is actively running.
export function isBlockingRequired(
  shieldEnabled: boolean,
  isActive: boolean,
  timerState: "FLOW" | "BREAK",
): boolean {
  return shieldEnabled && isActive && timerState === "FLOW";
}
