import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState } from 'react-native';
import 'react-native-reanimated';
import { ThemeProvider } from '@/context/ThemeContext';
import { PermissionGate } from '@/components/modules/PermissionGate';
import { Palette } from '@/constants/theme';
import {
  getNativeShieldStatus,
  isNativeShieldSupported,
  type NativeShieldStatus,
} from '@/lib/shieldService';

function readShieldGate(): { gate: 'app' | 'gate'; status: NativeShieldStatus | null } {
  if (!isNativeShieldSupported()) {
    return { gate: 'app', status: null };
  }
  const next = getNativeShieldStatus();
  const ok =
    next.hasUsageAccess &&
    next.canDrawOverlays &&
    next.ignoringBatteryOptimizations;
  return { gate: ok ? 'app' : 'gate', status: next };
}

function RootLayoutContent() {
  const [gate, setGate] = React.useState(() => readShieldGate());

  const refreshGate = React.useCallback(() => {
    setGate(readShieldGate());
  }, []);

  React.useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') refreshGate();
    });
    return () => {
      sub.remove();
    };
  }, [refreshGate]);

  if (gate.gate === 'gate' && gate.status) {
    return (
      <>
        <PermissionGate
          status={gate.status}
          onRefresh={refreshGate}
          onContinue={() => setGate((prev) => ({ ...prev, gate: 'app' }))}
        />
        <StatusBar style="light" />
      </>
    );
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="light" />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootLayoutContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
