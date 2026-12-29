import {
  STORAGE_KEY,
  getStoredState,
  saveStoredState,
  getEffectiveTimeLeft,
  isShieldEnforcing,
  migrateState,
  normalizeSite,
} from "../lib/storage";
import { AppStateData } from "../types";

const BREAK_ALARM = "focus-break-end";
const LEGACY_ALARMS = [
  "focus-keepalive",
  "focus-pomodoro-work-end",
  "focus-schedule-check",
];

function getSafeHttpUrl(raw: string): string | null {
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

function isUrlBlocked(targetUrl: string, blockedSites: string[]): boolean {
  if (
    !targetUrl ||
    targetUrl.startsWith("chrome://") ||
    targetUrl.startsWith("chrome-extension://") ||
    targetUrl.startsWith("about:") ||
    targetUrl.startsWith("edge://")
  ) {
    return false;
  }

  let hostname = "";
  try {
    hostname = new URL(targetUrl).hostname.toLowerCase();
  } catch {
    hostname = targetUrl.toLowerCase();
  }

  const lowerUrl = targetUrl.toLowerCase();
  return blockedSites.some((site) => {
    const cleanSite = normalizeSite(site);
    if (!cleanSite) return false;
    return hostname.includes(cleanSite) || lowerUrl.includes(cleanSite);
  });
}

async function enforceTabBlocking(state?: AppStateData): Promise<void> {
  if (typeof chrome === "undefined" || !chrome.tabs) return;

  const currentState = state || (await getStoredState());
  if (!isShieldEnforcing(currentState)) return;

  chrome.tabs.query({}, (tabs) => {
    if (!tabs) return;
    for (const tab of tabs) {
      if (tab.id && tab.url && isUrlBlocked(tab.url, currentState.shield.blockedSites)) {
        const blockedPageUrl = chrome.runtime.getURL(
          `blocked.html?target=${encodeURIComponent(tab.url)}`
        );
        chrome.tabs.update(tab.id, { url: blockedPageUrl }).catch(() => {});
      }
    }
  });
}

async function restoreBlockedTabs(): Promise<void> {
  if (typeof chrome === "undefined" || !chrome.tabs) return;

  const blockedPageBase = chrome.runtime.getURL("blocked.html");

  chrome.tabs.query({}, (tabs) => {
    if (!tabs) return;
    for (const tab of tabs) {
      if (tab.id && tab.url && tab.url.startsWith(blockedPageBase)) {
        try {
          const blockedUrl = new URL(tab.url);
          const safeTarget = getSafeHttpUrl(blockedUrl.searchParams.get("target") || "");
          if (safeTarget) {
            chrome.tabs.update(tab.id, { url: safeTarget }).catch(() => {});
          }
        } catch {}
      }
    }
  });
}

async function updateBadgeForState(state?: AppStateData): Promise<void> {
  if (typeof chrome === "undefined" || !chrome.action) return;

  const currentState = state || (await getStoredState());
  if (!currentState.isActive) {
    chrome.action.setBadgeText({ text: "" });
    return;
  }

  const timeLeft = getEffectiveTimeLeft(currentState);
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const badgeText =
    currentState.timerState === "FLOW"
      ? `${mins}m`
      : mins > 0
        ? `${mins}m`
        : `${secs}s`;

  chrome.action.setBadgeText({ text: badgeText });
  chrome.action.setBadgeBackgroundColor({
    color: currentState.timerState === "FLOW" ? "#506384" : "#2c2c3a",
  });
}

async function syncBreakAlarm(state: AppStateData): Promise<void> {
  if (typeof chrome === "undefined" || !chrome.alarms) return;

  if (state.isActive && state.timerState === "BREAK" && state.targetEndTime) {
    if (state.targetEndTime <= Date.now()) {
      await handleBreakFinished();
    } else {
      await chrome.alarms.create(BREAK_ALARM, { when: state.targetEndTime });
    }
  } else {
    await chrome.alarms.clear(BREAK_ALARM);
  }
}

async function handleBreakFinished(): Promise<void> {
  if (typeof chrome !== "undefined" && chrome.alarms) {
    await chrome.alarms.clear(BREAK_ALARM);
  }

  const state = await getStoredState();
  if (!state.isActive || state.timerState !== "BREAK") {
    return;
  }

  const autoStart = Boolean(state.timerSettings.autoStartTimer);
  const nextState = await saveStoredState({
    isActive: autoStart,
    timerState: "FLOW",
    timeLeft: 0,
    timerAnchorTimestamp: autoStart ? Date.now() : null,
    targetEndTime: null,
  });

  await updateBadgeForState(nextState);

  if (isShieldEnforcing(nextState)) {
    enforceTabBlocking(nextState);
  } else {
    restoreBlockedTabs();
  }

  if (typeof chrome !== "undefined" && chrome.notifications) {
    const iconUrl =
      typeof chrome.runtime?.getURL === "function"
        ? chrome.runtime.getURL("icons/icon128.png")
        : "icons/icon128.png";
    chrome.notifications.create({
      type: "basic",
      iconUrl,
      title: "Break finished",
      message: "Break is over. Ready to focus again.",
      priority: 2,
    });
  }
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.target !== "background") return;

    if (message.action === "RESTORE_BLOCKED_TABS") {
      restoreBlockedTabs().then(() => sendResponse({ success: true }));
      return true;
    }

    if (message.action === "CHECK_BREAK_END") {
      getStoredState().then(async (state) => {
        if (
          state.isActive &&
          state.timerState === "BREAK" &&
          state.targetEndTime &&
          state.targetEndTime <= Date.now()
        ) {
          await handleBreakFinished();
        }
        sendResponse({ success: true });
      });
      return true;
    }
  });
}

if (typeof chrome !== "undefined" && chrome.tabs) {
  chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    const url = changeInfo.url || tab.url;
    const state = await getStoredState();
    if (url && isShieldEnforcing(state) && isUrlBlocked(url, state.shield.blockedSites)) {
      const blockedPageUrl = chrome.runtime.getURL(
        `blocked.html?target=${encodeURIComponent(url)}`
      );
      chrome.tabs.update(tabId, { url: blockedPageUrl }).catch(() => {});
    }
    await updateBadgeForState(state);
  });

  chrome.tabs.onActivated.addListener(async (activeInfo) => {
    const state = await getStoredState();
    if (isShieldEnforcing(state)) {
      chrome.tabs.get(activeInfo.tabId, (tab) => {
        if (tab?.id && tab.url && isUrlBlocked(tab.url, state.shield.blockedSites)) {
          const blockedPageUrl = chrome.runtime.getURL(
            `blocked.html?target=${encodeURIComponent(tab.url)}`
          );
          chrome.tabs.update(tab.id, { url: blockedPageUrl }).catch(() => {});
        }
      });
    }
    await updateBadgeForState(state);
  });
}

if (typeof chrome !== "undefined" && chrome.windows && chrome.windows.onFocusChanged) {
  chrome.windows.onFocusChanged.addListener(async () => {
    await updateBadgeForState();
  });
}

if (typeof chrome !== "undefined" && chrome.alarms) {
  chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === BREAK_ALARM) {
      await handleBreakFinished();
    }
  });
}

if (typeof chrome !== "undefined" && chrome.storage) {
  chrome.storage.onChanged.addListener(async (changes, areaName) => {
    if (areaName === "local" && changes[STORAGE_KEY]) {
      const rawNew = changes[STORAGE_KEY].newValue;
      const rawOld = changes[STORAGE_KEY].oldValue;
      if (!rawNew) return;

      const newState = migrateState(rawNew);
      const oldState = rawOld ? migrateState(rawOld) : null;

      await syncBreakAlarm(newState);

      const oldEnforcing = oldState ? isShieldEnforcing(oldState) : false;
      const newEnforcing = isShieldEnforcing(newState);

      if (newEnforcing) {
        enforceTabBlocking(newState);
      } else if (oldEnforcing && !newEnforcing) {
        restoreBlockedTabs();
      }

      await updateBadgeForState(newState);
    }
  });
}

getStoredState().then(async (state) => {
  if (typeof chrome !== "undefined" && chrome.alarms) {
    for (const legacyAlarm of LEGACY_ALARMS) {
      chrome.alarms.clear(legacyAlarm).catch(() => {});
    }
  }

  if (isShieldEnforcing(state)) {
    enforceTabBlocking(state);
  } else {
    restoreBlockedTabs();
  }

  await syncBreakAlarm(state);
  await updateBadgeForState(state);
});
