import { Tabs } from 'expo-router';
import React from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, sansFontFamily } from '@/constants/theme';
import { useAppStore } from '@/lib/store';
import { drainShieldViolations, syncShieldService } from '@/lib/shieldService';

const TAB_LABELS: Record<string, string> = {
  index: 'Focus',
  tasks: 'Tasks',
  journal: 'Stats',
  shield: 'Shield',
  settings: 'Settings',
};

function ZenBottomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 2);

  return (
    <View style={[styles.tabBar, { paddingBottom: bottomPad }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const label = TAB_LABELS[route.name] ?? route.name;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            style={styles.tabBtn}
          >
            <Text
              style={[
                styles.tabLabel,
                { color: focused ? Palette.text : Palette.subtleText },
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const {
    isActive,
    setTimeLeft,
    setIsActive,
    setTimerState,
    timerState,
    autoStartFlow,
  } = useAppStore();

  React.useEffect(() => {
    if (!isActive) return;

    // Wall-clock delta catches up elapsed time after the app returns from background.
    let lastTick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const delta = Math.max(1, Math.round((now - lastTick) / 1000));
      lastTick = now;
      setTimeLeft((prev) => {
        if (timerState === 'BREAK') {
          const next = prev - delta;
          if (next <= 0) {
            setTimerState('FLOW');
            if (!autoStartFlow) {
              setIsActive(false);
            }
            return 0;
          }
          return next;
        }
        return prev + delta;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [isActive, setTimeLeft, timerState, setTimerState, setIsActive, autoStartFlow]);

  React.useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        drainShieldViolations();
      }
      syncShieldService();
    });
    return () => sub.remove();
  }, []);

  React.useEffect(() => {
    syncShieldService();
    return useAppStore.subscribe((state, prev) => {
      if (
        state.shield !== prev.shield ||
        state.isActive !== prev.isActive ||
        state.timerState !== prev.timerState
      ) {
        syncShieldService();
      }
    });
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />
      <View style={styles.content}>
        <Tabs
          tabBar={(props) => <ZenBottomTabBar {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: Palette.background },
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Focus' }} />
          <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
          <Tabs.Screen name="journal" options={{ title: 'Stats' }} />
          <Tabs.Screen name="shield" options={{ title: 'Shield' }} />
          <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.borderHairline,
    paddingTop: 2,
    paddingHorizontal: 4,
    minHeight: 48,
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: sansFontFamily,
    fontSize: 11,
    fontWeight: '400',
  },
});
