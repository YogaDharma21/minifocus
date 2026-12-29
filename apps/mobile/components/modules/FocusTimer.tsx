import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Palette, Radius, monoFontFamily, sansFontFamily } from '@/constants/theme';
import { getBreakSeconds, useAppStore } from '@/lib/store';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function FocusTimer() {
  const {
    timerState,
    timeLeft,
    setTimeLeft,
    isActive,
    setIsActive,
    setTimerState,
    setSessionStartTime,
    breakRatio,
    autoStartBreak,
    autoStartFlow,
    addSession,
    tasks,
    selectedTaskId,
    setSelectedTaskId,
  } = useAppStore();

  const [taskMenuOpen, setTaskMenuOpen] = useState(false);

  const openTasks = tasks.filter((task) => !task.completed);
  const attachedTask = openTasks.find((task) => task.id === selectedTaskId) ?? null;
  const hasElapsed = isActive || timeLeft > 0 || timerState === 'BREAK';

  const handleToggleTimer = () => {
    const nextActive = !isActive;
    if (nextActive && timerState === 'FLOW' && timeLeft === 0) {
      setSessionStartTime(new Date().toISOString());
    }
    setIsActive(nextActive);
  };

  const handleReset = () => {
    setIsActive(false);
    setTimerState('FLOW');
    setTimeLeft(0);
    setSessionStartTime(null);
  };

  const handleDone = () => {
    if (timerState === 'FLOW') {
      const flowSeconds = Math.max(0, Math.floor(timeLeft));
      if (flowSeconds > 0) {
        addSession({
          id: `${Date.now()}`,
          date: new Date().toISOString(),
          duration: flowSeconds,
          mode: 'STOPWATCH',
          taskId: attachedTask?.id,
          taskName: attachedTask?.text,
        });
      }

      const breakSeconds = getBreakSeconds(flowSeconds, breakRatio);
      if (breakSeconds > 0) {
        setTimerState('BREAK');
        setTimeLeft(breakSeconds);
        setIsActive(autoStartBreak);
      } else {
        setTimerState('FLOW');
        setTimeLeft(0);
        setIsActive(false);
      }
      setSessionStartTime(null);
      return;
    }

    setTimerState('FLOW');
    setTimeLeft(0);
    setIsActive(autoStartFlow);
    setSessionStartTime(autoStartFlow ? new Date().toISOString() : null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.stateLabel}>{timerState === 'BREAK' ? 'Break' : 'Flow'}</Text>
      <Text style={styles.clock}>{formatClock(timeLeft)}</Text>

      <Pressable
        onPress={() => setTaskMenuOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Attach task"
        accessibilityState={{ expanded: taskMenuOpen }}
        style={styles.attachBtn}
      >
        <Text
          style={[
            styles.attachText,
            attachedTask ? styles.attachTextActive : undefined,
          ]}
          numberOfLines={1}
        >
          {attachedTask ? attachedTask.text : 'Attach task'}
        </Text>
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          onPress={handleToggleTimer}
          accessibilityRole="button"
          accessibilityLabel={isActive ? 'Pause' : 'Start'}
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed ? styles.primaryPressed : undefined,
          ]}
        >
          <Text style={styles.primaryBtnText}>{isActive ? 'Pause' : 'Start'}</Text>
        </Pressable>

        {hasElapsed ? (
          <>
            <Pressable
              onPress={handleReset}
              accessibilityRole="button"
              accessibilityLabel="Reset"
              style={styles.textBtn}
            >
              <Text style={styles.textBtnLabel}>Reset</Text>
            </Pressable>
            <Pressable
              onPress={handleDone}
              accessibilityRole="button"
              accessibilityLabel="Done"
              style={styles.textBtn}
            >
              <Text style={styles.textBtnLabel}>Done</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <Modal
        visible={taskMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTaskMenuOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setTaskMenuOpen(false)}
        >
          <Pressable style={styles.menu} onPress={() => {}}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => {
                  setSelectedTaskId(null);
                  setTaskMenuOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="No task"
                style={[
                  styles.menuItem,
                  !selectedTaskId ? styles.menuItemActive : undefined,
                ]}
              >
                <Text
                  style={[
                    styles.menuItemText,
                    !selectedTaskId ? styles.menuItemTextActive : undefined,
                  ]}
                >
                  No task
                </Text>
              </Pressable>

              {openTasks.map((task) => {
                const active = task.id === selectedTaskId;
                return (
                  <Pressable
                    key={task.id}
                    onPress={() => {
                      setSelectedTaskId(task.id);
                      setTaskMenuOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={task.text}
                    style={[
                      styles.menuItem,
                      active ? styles.menuItemActive : undefined,
                    ]}
                  >
                    <Text
                      style={[
                        styles.menuItemText,
                        active ? styles.menuItemTextActive : undefined,
                      ]}
                      numberOfLines={1}
                    >
                      {task.text}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
    gap: 18,
    backgroundColor: Palette.background,
  },
  stateLabel: {
    fontFamily: sansFontFamily,
    fontSize: 12,
    color: Palette.subtleText,
    letterSpacing: 0.48,
  },
  clock: {
    fontFamily: monoFontFamily,
    fontSize: 58,
    fontWeight: '300',
    lineHeight: 62,
    letterSpacing: -2.4,
    color: Palette.text,
    fontVariant: ['tabular-nums'],
  },
  attachBtn: {
    minHeight: 44,
    maxWidth: 280,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachText: {
    fontFamily: sansFontFamily,
    fontSize: 12,
    color: Palette.subtleText,
  },
  attachTextActive: {
    fontSize: 13,
    color: Palette.mutedText,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginTop: 8,
  },
  primaryBtn: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 24,
    borderRadius: Radius.control,
    backgroundColor: Palette.pigment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPressed: {
    transform: [{ scale: 0.98 }],
  },
  primaryBtnText: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    fontWeight: '500',
    color: Palette.pigmentFg,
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
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  menu: {
    width: '100%',
    maxWidth: 320,
    maxHeight: 360,
    padding: 6,
    borderRadius: Radius.overlay,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  menuItem: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.control,
    justifyContent: 'center',
  },
  menuItemActive: {
    backgroundColor: Palette.active,
  },
  menuItemText: {
    fontFamily: sansFontFamily,
    fontSize: 13,
    color: Palette.mutedText,
  },
  menuItemTextActive: {
    color: Palette.text,
  },
});
