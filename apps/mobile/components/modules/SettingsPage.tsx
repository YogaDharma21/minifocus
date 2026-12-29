import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ZenSwitch } from '@/components/ui/ZenSwitch';
import { Palette, monoFontFamily, sansFontFamily } from '@/constants/theme';
import { useAppStore, type BreakRatio } from '@/lib/store';

const RATIOS: BreakRatio[] = ['1/5', '1/4', '1/3'];

export function SettingsPage() {
  const {
    breakRatio,
    setBreakRatio,
    autoStartBreak,
    setAutoStartBreak,
    autoStartFlow,
    setAutoStartFlow,
    tasks,
    sessions,
    shield,
    resetAllData,
  } = useAppStore();

  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showNotice = (message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setNotice(null);
    }, 2200);
  };

  const handleExportJson = async () => {
    const payload = JSON.stringify(
      {
        tasks,
        settings: {
          breakRatio,
          autoStartBreak,
          autoStartFlow,
        },
        shield,
        sessions,
      },
      null,
      2,
    );

    if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'minifocus.json';
      document.body.appendChild(anchor);
      anchor.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        anchor.remove();
      }, 0);
      showNotice('Exported minifocus.json');
      return;
    }

    try {
      await Share.share({
        title: 'minifocus.json',
        message: payload,
      });
      showNotice('Exported minifocus.json');
    } catch {
      showNotice('Export failed');
    }
  };

  const handleConfirmReset = () => {
    resetAllData();
    setConfirmReset(false);
    showNotice('Data cleared');
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.row}>
        <Text style={styles.label}>Break ratio</Text>
        <View style={styles.ratioGroup} accessibilityRole="radiogroup" accessibilityLabel="Break ratio">
          {RATIOS.map((ratio) => {
            const active = breakRatio === ratio;
            return (
              <Pressable
                key={ratio}
                onPress={() => setBreakRatio(ratio)}
                accessibilityRole="button"
                accessibilityLabel={`Break ratio ${ratio}`}
                accessibilityState={{ selected: active }}
                style={[styles.ratioBtn, active ? styles.ratioBtnActive : undefined]}
              >
                <Text
                  style={[
                    styles.ratioText,
                    active ? styles.ratioTextActive : undefined,
                  ]}
                >
                  {ratio}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Auto-start break</Text>
        <ZenSwitch
          value={autoStartBreak}
          accessibilityLabel="Auto-start break"
          onPress={() => setAutoStartBreak(!autoStartBreak)}
        />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Auto-start flow</Text>
        <ZenSwitch
          value={autoStartFlow}
          accessibilityLabel="Auto-start flow"
          onPress={() => setAutoStartFlow(!autoStartFlow)}
        />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Export JSON</Text>
        <Pressable
          onPress={() => {
            void handleExportJson();
          }}
          accessibilityRole="button"
          accessibilityLabel="Download"
          style={styles.textBtn}
        >
          <Text style={styles.textBtnLabel}>Download</Text>
        </Pressable>
      </View>

      <View style={[styles.row, styles.lastRow]}>
        <Text style={styles.label}>Reset data</Text>
        {confirmReset ? (
          <View style={styles.confirmGroup}>
            <Pressable
              onPress={() => setConfirmReset(false)}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              style={styles.textBtn}
            >
              <Text style={styles.subtleBtnLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirmReset}
              accessibilityRole="button"
              accessibilityLabel="Confirm"
              style={styles.textBtn}
            >
              <Text style={styles.confirmBtnLabel}>Confirm</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmReset(true)}
            accessibilityRole="button"
            accessibilityLabel="Reset"
            style={styles.textBtn}
          >
            <Text style={styles.subtleBtnLabel}>Reset</Text>
          </Pressable>
        )}
      </View>

      {notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 28,
    backgroundColor: Palette.background,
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
  label: {
    fontFamily: sansFontFamily,
    fontSize: 14,
    color: Palette.text,
  },
  ratioGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ratioBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  ratioBtnActive: {
    borderBottomColor: Palette.text,
  },
  ratioText: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    color: Palette.subtleText,
    fontVariant: ['tabular-nums'],
  },
  ratioTextActive: {
    color: Palette.text,
  },
  textBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBtnLabel: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    color: Palette.mutedText,
  },
  subtleBtnLabel: {
    fontFamily: sansFontFamily,
    fontSize: 12,
    color: Palette.subtleText,
  },
  confirmBtnLabel: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    color: Palette.text,
  },
  confirmGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  notice: {
    marginTop: 20,
    fontFamily: sansFontFamily,
    fontSize: 12,
    color: Palette.mutedText,
  },
});
