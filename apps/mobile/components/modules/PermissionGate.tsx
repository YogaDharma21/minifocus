import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZenSwitch } from '@/components/ui/ZenSwitch';
import { Palette, Radius, sansFontFamily } from '@/constants/theme';
import {
  openBatteryOptimizationSettings,
  openOverlaySettings,
  openUsageAccessSettings,
  type NativeShieldStatus,
} from '@/lib/shieldService';

interface PermissionRow {
  key: string;
  label: string;
  granted: boolean;
  onPress: () => Promise<void>;
}

export function PermissionGate({
  status,
  onRefresh,
  onContinue,
}: {
  status: NativeShieldStatus;
  onRefresh: () => void;
  onContinue: () => void;
}) {
  const insets = useSafeAreaInsets();

  const rows: PermissionRow[] = [
    {
      key: 'usage',
      label: 'Usage access',
      granted: status.hasUsageAccess,
      onPress: openUsageAccessSettings,
    },
    {
      key: 'overlay',
      label: 'Display over apps',
      granted: status.canDrawOverlays,
      onPress: openOverlaySettings,
    },
    {
      key: 'battery',
      label: 'Battery unrestricted',
      granted: status.ignoringBatteryOptimizations,
      onPress: openBatteryOptimizationSettings,
    },
  ];

  const complete = rows.every((row) => row.granted);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 16) + 20,
          paddingBottom: Math.max(insets.bottom, 16) + 12,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.title}>Permissions</Text>
        <View>
          {rows.map((row, index) => {
            const isLast = index === rows.length - 1;
            return (
              <View
                key={row.key}
                style={[styles.row, isLast ? styles.lastRow : undefined]}
              >
                <Text style={styles.rowLabel}>{row.label}</Text>
                <ZenSwitch
                  value={row.granted}
                  accessibilityLabel={row.label}
                  onPress={() => {
                    void row.onPress().finally(onRefresh);
                  }}
                />
              </View>
            );
          })}
        </View>
      </View>

      <Pressable
        onPress={complete ? onContinue : undefined}
        disabled={!complete}
        accessibilityRole="button"
        accessibilityLabel="Continue"
        accessibilityState={{ disabled: !complete }}
        style={({ pressed }) => [
          styles.continueBtn,
          !complete ? styles.continueDisabled : undefined,
          pressed && complete ? styles.continuePressed : undefined,
        ]}
      >
        <Text style={styles.continueText}>Continue</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    backgroundColor: Palette.background,
    paddingHorizontal: 20,
  },
  title: {
    fontFamily: sansFontFamily,
    fontSize: 20,
    fontWeight: '500',
    letterSpacing: -0.4,
    color: Palette.text,
    marginBottom: 28,
  },
  row: {
    minHeight: 60,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  rowLabel: {
    fontFamily: sansFontFamily,
    fontSize: 14,
    color: Palette.text,
    flex: 1,
  },
  continueBtn: {
    width: '100%',
    minHeight: 44,
    borderRadius: Radius.control,
    backgroundColor: Palette.pigment,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  continueDisabled: {
    opacity: 0.42,
  },
  continuePressed: {
    transform: [{ scale: 0.98 }],
  },
  continueText: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    fontWeight: '500',
    color: Palette.pigmentFg,
  },
});
