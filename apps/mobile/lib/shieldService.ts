import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import * as IntentLauncher from 'expo-intent-launcher';
import {
  areNotificationsEnabled,
  canDrawOverlays,
  drainViolations,
  hasUsageAccess,
  isFocusShieldAvailable,
  isIgnoringBatteryOptimizations,
  isServiceRunning,
  startShield,
  stopShield,
} from '@/modules/shield';
import { isBlockingRequired } from './shield';
import { useAppStore } from './store';

export function isExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

/** True only in an Android dev or production build with the native module linked. */
export function isNativeShieldSupported(): boolean {
  return Platform.OS === 'android' && !isExpoGo() && isFocusShieldAvailable();
}

export interface NativeShieldStatus {
  supported: boolean;
  expoGo: boolean;
  hasUsageAccess: boolean;
  canDrawOverlays: boolean;
  serviceRunning: boolean;
  ignoringBatteryOptimizations: boolean;
  notificationsEnabled: boolean;
}

export function getNativeShieldStatus(): NativeShieldStatus {
  const supported = isNativeShieldSupported();
  return {
    supported,
    expoGo: isExpoGo(),
    hasUsageAccess: supported && hasUsageAccess(),
    canDrawOverlays: supported && canDrawOverlays(),
    serviceRunning: supported && isServiceRunning(),
    ignoringBatteryOptimizations: supported && isIgnoringBatteryOptimizations(),
    notificationsEnabled: supported ? areNotificationsEnabled() : true,
  };
}

export async function openUsageAccessSettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.USAGE_ACCESS_SETTINGS);
  } catch {
    // Settings screen unavailable on this device.
  }
}

export async function openOverlaySettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.MANAGE_OVERLAY_PERMISSION, {
      data: `package:${Application.applicationId ?? ''}`,
    });
  } catch {
    // Settings screen unavailable on this device.
  }
}

export async function openBatteryOptimizationSettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
      { data: `package:${Application.applicationId ?? ''}` },
    );
  } catch {
    // Settings screen unavailable on this device.
  }
}

export async function openAppDetailsSettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.APPLICATION_DETAILS_SETTINGS,
      { data: `package:${Application.applicationId ?? ''}` },
    );
  } catch {
    // Settings screen unavailable on this device.
  }
}

/**
 * Start or stop the native foreground blocking service to match current state.
 * Pass false for urlBlocking and an empty allowedSites array to keep the 4-arg native signature stable.
 */
export function syncShieldService(): void {
  if (!isNativeShieldSupported()) return;
  const { shield, isActive, timerState } = useAppStore.getState();
  const shouldRun =
    isBlockingRequired(shield.enabled, isActive, timerState) && hasUsageAccess() && canDrawOverlays();
  if (shouldRun) {
    startShield(shield.blockedApps, false, shield.blockedSites, []);
  } else if (isServiceRunning()) {
    stopShield();
  }
}

/** Drain queued native violations without storing removed distraction rows. */
export function drainShieldViolations(): number {
  if (!isNativeShieldSupported()) return 0;
  return drainViolations().length;
}
