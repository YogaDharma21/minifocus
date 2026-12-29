import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Palette, Radius } from '@/constants/theme';

interface ZenSwitchProps {
  value: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
}

export function ZenSwitch({
  value,
  onPress,
  accessibilityLabel,
  disabled = false,
}: ZenSwitchProps) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      style={[styles.hitBox, disabled ? styles.disabled : undefined]}
    >
      <View
        style={[
          styles.track,
          { backgroundColor: value ? Palette.pigment : Palette.active },
        ]}
      >
        <View
          style={[
            styles.thumb,
            {
              backgroundColor: value ? Palette.pigmentFg : Palette.mutedText,
              transform: [{ translateX: value ? 16 : 0 }],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitBox: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
  },
  track: {
    width: 34,
    height: 18,
    borderRadius: Radius.pill,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  thumb: {
    width: 12,
    height: 12,
    borderRadius: Radius.pill,
  },
  disabled: {
    opacity: 0.42,
  },
});
