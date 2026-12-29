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

const MULTI_PART_TLDS = new Set([
  "co.uk",
  "org.uk",
  "gov.uk",
  "ac.uk",
  "com.au",
  "net.au",
  "org.au",
  "co.jp",
  "ne.jp",
  "or.jp",
  "com.br",
  "co.nz",
  "co.in",
  "co.za",
  "co.kr",
  "com.cn",
  "com.sg",
  "com.mx",
  "com.ar",
  "com.tw",
  "com.hk",
  "co.id",
  "com.tr",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function siteKeyword(site: string): string | null {
  const clean = normalizeSite(site);
  const labels = clean.split(".").filter(Boolean);
  if (labels.length < 2) return null;
  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  const brandIndex =
    labels.length >= 3 && MULTI_PART_TLDS.has(lastTwo)
      ? labels.length - 3
      : labels.length - 2;
  const name = labels[brandIndex];
  return name && name.length >= 3 ? name : null;
}

// Check whether a window title indicates a blocked site is visible.
export function titleMatchesBlockedSite(
  title: string,
  blockedSites: string[],
): string | null {
  if (!title) return null;
  const lowerTitle = title.toLowerCase();

  for (const site of blockedSites) {
    const clean = normalizeSite(site);
    if (!clean) continue;
    const domainPattern = new RegExp(
      `(?:^|[^a-z0-9-])${escapeRegExp(clean)}(?:$|[^a-z0-9-])`,
      "i",
    );
    if (domainPattern.test(lowerTitle)) return clean;
    const keyword = siteKeyword(site);
    if (keyword !== null) {
      const keywordPattern = new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "i");
      if (keywordPattern.test(lowerTitle)) return clean;
    }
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
