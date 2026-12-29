import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { TasksPage } from '@/components/modules/TasksPage';
import { Palette } from '@/constants/theme';
import { useAppStore } from '@/lib/store';

export default function TasksScreen() {
  const { setView } = useAppStore();

  useEffect(() => {
    setView('TASKS');
  }, [setView]);

  return (
    <View style={styles.container}>
      <TasksPage />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
