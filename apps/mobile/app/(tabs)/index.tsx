import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { FocusTimer } from '@/components/modules/FocusTimer';
import { Palette } from '@/constants/theme';
import { useAppStore } from '@/lib/store';

export default function FocusScreen() {
  const { setView } = useAppStore();

  useEffect(() => {
    setView('FOCUS');
  }, [setView]);

  return (
    <View style={styles.container}>
      <FocusTimer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
