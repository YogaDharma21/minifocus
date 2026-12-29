import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatsJournal } from '@/components/modules/StatsJournal';
import { Palette } from '@/constants/theme';
import { useAppStore } from '@/lib/store';

export default function JournalScreen() {
  const { setView } = useAppStore();

  useEffect(() => {
    setView('JOURNAL');
  }, [setView]);

  return (
    <View style={styles.container}>
      <StatsJournal />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
