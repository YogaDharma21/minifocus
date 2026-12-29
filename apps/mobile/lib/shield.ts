export interface ShieldConfig {
  enabled: boolean;
  blockedSites: string[];
  blockedApps: string[];
}

export const DEFAULT_BLOCKED_SITES: string[] = [
  'instagram.com',
  'reddit.com',
];

export const DEFAULT_BLOCKED_APPS: string[] = [
  'com.zhiliaoapp.musically',
  'com.google.android.youtube',
];

export const DEFAULT_SHIELD_CONFIG: ShieldConfig = {
  enabled: true,
  blockedSites: DEFAULT_BLOCKED_SITES,
  blockedApps: DEFAULT_BLOCKED_APPS,
};

const PACKAGE_PREFIX_PATTERN =
  /^(com|org|net|io|app|tv|me|de|fr|jp|uk|ru|br|id|in|co|ai|dev|xyz|gg|gov|edu)\.[a-z0-9_]+(\.[a-z0-9_]+)*$/i;

/** Strip scheme, www prefix, path, and port from a user-entered domain. */
export function normalizeSite(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/:?#]/)[0]
    .trim();
}

/** Normalize an Android package name or plain app token for mobile. */
export function normalizeAppName(input: string): string {
  return input.trim().toLowerCase();
}

/** Classify unified shield input as either an app rule or a site rule. */
export function classifyShieldRule(input: string): { kind: 'site' | 'app'; value: string } | null {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;

  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('www.') || raw.includes('/')) {
    const site = normalizeSite(raw);
    return site ? { kind: 'site', value: site } : null;
  }

  if (PACKAGE_PREFIX_PATTERN.test(raw) || !raw.includes('.')) {
    const app = normalizeAppName(raw);
    return app ? { kind: 'app', value: app } : null;
  }

  const site = normalizeSite(raw);
  return site ? { kind: 'site', value: site } : null;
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

function matchesSiteList(target: string, hostname: string, list: string[]): boolean {
  const lowerTarget = target.toLowerCase();
  return list.some((site) => {
    const clean = normalizeSite(site);
    if (!clean) return false;
    return hostname.includes(clean) || lowerTarget.includes(clean);
  });
}

export function isSiteBlocked(targetUrl: string, blockedSites: string[]): boolean {
  if (!targetUrl) return false;
  const lower = targetUrl.toLowerCase();
  if (
    lower.startsWith('chrome://') ||
    lower.startsWith('chrome-extension://') ||
    lower.startsWith('about:') ||
    lower.startsWith('edge://') ||
    lower.startsWith('exp://') ||
    lower.startsWith('minifocus://') ||
    lower.startsWith('focus://')
  ) {
    return false;
  }
  const hostname = extractHostname(targetUrl);
  return matchesSiteList(targetUrl, hostname, blockedSites);
}

/** Shield enforces only while a Flow session is actively running. */
export function isBlockingRequired(
  shieldEnabled: boolean,
  isActive: boolean,
  timerState: 'FLOW' | 'BREAK',
): boolean {
  return shieldEnabled && isActive && timerState === 'FLOW';
}
