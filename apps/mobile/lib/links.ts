import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { isBlockingRequired, isSiteBlocked } from './shield';
import { useAppStore } from './store';

function isHttpUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return lower.startsWith('http://') || lower.startsWith('https://');
}

export function isUrlShieldBlocked(url: string): boolean {
  const { shield, isActive, timerState } = useAppStore.getState();
  if (!isBlockingRequired(shield.enabled, isActive, timerState)) return false;
  return isSiteBlocked(url, shield.blockedSites);
}

/** Open a URL only when Shield allows it during an active Flow session. */
export async function openShieldCheckedUrl(url: string): Promise<{ blocked: boolean }> {
  if (isUrlShieldBlocked(url)) {
    return { blocked: true };
  }
  try {
    if (isHttpUrl(url) && process.env.EXPO_OS !== 'web') {
      await WebBrowser.openBrowserAsync(url);
    } else {
      await Linking.openURL(url);
    }
  } catch {
    // Ignore link open failures on unsupported hosts.
  }
  return { blocked: false };
}
