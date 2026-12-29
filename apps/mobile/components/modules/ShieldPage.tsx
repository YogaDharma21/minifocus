import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CloseIcon } from '@/components/ui/Icons';
import { ZenSwitch } from '@/components/ui/ZenSwitch';
import { Palette, Radius, monoFontFamily, sansFontFamily } from '@/constants/theme';
import { useAppStore } from '@/lib/store';

interface ShieldRuleRow {
  kind: 'site' | 'app';
  value: string;
}

// Native Android ShieldService enforces blockedApps while site entries stay persisted for cross-platform parity.
export function ShieldPage() {
  const { shield, setShieldEnabled, addShieldRule, removeShieldRule } = useAppStore();
  const [draft, setDraft] = useState('');
  const [inputFocused, setInputFocused] = useState(false);

  const items = useMemo<ShieldRuleRow[]>(() => {
    const sites = shield.blockedSites.map((value) => ({ kind: 'site' as const, value }));
    const apps = shield.blockedApps.map((value) => ({ kind: 'app' as const, value }));
    return [...sites, ...apps];
  }, [shield.blockedApps, shield.blockedSites]);

  const handleAdd = () => {
    const clean = draft.trim();
    if (!clean) return;
    addShieldRule(clean);
    setDraft('');
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Focus Shield</Text>
        <ZenSwitch
          value={shield.enabled}
          accessibilityLabel="Toggle Focus Shield"
          onPress={() => setShieldEnabled(!shield.enabled)}
        />
      </View>

      <View style={styles.addRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          onSubmitEditing={handleAdd}
          placeholder="Add site or app"
          placeholderTextColor={Palette.subtleText}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          accessibilityLabel="Add site or app"
          style={[
            styles.input,
            inputFocused ? styles.inputFocused : undefined,
          ]}
        />
        <Pressable
          onPress={handleAdd}
          accessibilityRole="button"
          accessibilityLabel="Add"
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>

      <View>
        {items.length > 0 ? (
          items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <View
                key={`${item.kind}:${item.value}`}
                style={[styles.row, isLast ? styles.lastRow : undefined]}
              >
                <Text style={styles.itemText} numberOfLines={1}>
                  {item.value}
                </Text>
                <Pressable
                  onPress={() => removeShieldRule(item.value, item.kind)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.value}`}
                  style={styles.iconBtn}
                >
                  <CloseIcon size={14} color={Palette.subtleText} />
                </Pressable>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>No blocked items</Text>
        )}
      </View>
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
  toggleRow: {
    minHeight: 60,
    paddingBottom: 10,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  toggleLabel: {
    fontFamily: sansFontFamily,
    fontSize: 14,
    color: Palette.text,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    marginBottom: 24,
  },
  input: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 2,
    paddingVertical: 8,
    fontFamily: monoFontFamily,
    fontSize: 13,
    color: Palette.text,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  inputFocused: {
    borderBottomColor: Palette.ring,
  },
  addBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  addBtnText: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    color: Palette.mutedText,
  },
  row: {
    minHeight: 48,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  itemText: {
    flex: 1,
    minWidth: 0,
    fontFamily: monoFontFamily,
    fontSize: 13,
    color: Palette.mutedText,
  },
  iconBtn: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emptyText: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    color: Palette.subtleText,
    paddingVertical: 20,
  },
});
