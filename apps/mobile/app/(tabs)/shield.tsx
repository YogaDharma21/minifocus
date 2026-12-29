import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { ShieldPage } from '@/components/modules/ShieldPage';
import { Palette } from '@/constants/theme';
import { useAppStore } from '@/lib/store';

export default function ShieldScreen() {
  const { setView } = useAppStore();

  useEffect(() => {
    setView('SHIELD');
  }, [setView]);

  return (
    <View style={styles.container}>
      <ShieldPage />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
});
