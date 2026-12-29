import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SettingsPage } from '@/components/modules/SettingsPage';
import { Palette } from '@/constants/theme';
import { useAppStore } from '@/lib/store';

export default function SettingsScreen() {
  const { setView } = useAppStore();

  useEffect(() => {
    setView('SETTINGS');
  }, [setView]);

  return (
    <View style={styles.container}>
      <SettingsPage />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
