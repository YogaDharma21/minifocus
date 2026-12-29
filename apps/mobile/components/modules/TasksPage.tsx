import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CheckIcon, CloseIcon } from '@/components/ui/Icons';
import { Palette, Radius, sansFontFamily } from '@/constants/theme';
import { useAppStore, type TaskItem } from '@/lib/store';

export function TasksPage() {
  const router = useRouter();
  const {
    tasks,
    addTask,
    toggleTask,
    deleteTask,
    setSelectedTaskId,
    setView,
  } = useAppStore();

  const [draft, setDraft] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const activeTasks = tasks.filter((task) => !task.completed);
  const completedTasks = tasks.filter((task) => task.completed);

  const handleAdd = () => {
    const clean = draft.trim();
    if (!clean) return;
    addTask(clean);
    setDraft('');
  };

  const handleFocusTask = (task: TaskItem) => {
    if (task.completed) return;
    setSelectedTaskId(task.id);
    setView('FOCUS');
    router.navigate('/(tabs)');
  };

  const renderRow = (task: TaskItem, index: number, total: number) => {
    const isLast = index === total - 1;
    return (
      <View
        key={task.id}
        style={[styles.row, isLast ? styles.lastRow : undefined]}
      >
        <Pressable
          onPress={() => toggleTask(task.id)}
          accessibilityRole="button"
          accessibilityLabel={`Toggle ${task.text}`}
          accessibilityState={{ checked: task.completed }}
          style={styles.checkBtn}
        >
          <View
            style={[
              styles.checkBox,
              task.completed ? styles.checkBoxDone : undefined,
            ]}
          >
            {task.completed ? <CheckIcon size={11} color={Palette.pigmentFg} /> : null}
          </View>
        </Pressable>

        <Pressable
          onPress={() => handleFocusTask(task)}
          accessibilityRole="button"
          accessibilityLabel={task.text}
          style={styles.titleBtn}
        >
          <Text
            style={[
              styles.titleText,
              task.completed ? styles.titleTextDone : undefined,
            ]}
            numberOfLines={1}
          >
            {task.text}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => deleteTask(task.id)}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${task.text}`}
          style={styles.iconBtn}
        >
          <CloseIcon size={14} color={Palette.subtleText} />
        </Pressable>
      </View>
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.addRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          onSubmitEditing={handleAdd}
          placeholder="Add a task"
          placeholderTextColor={Palette.subtleText}
          returnKeyType="done"
          accessibilityLabel="Add a task"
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
        {activeTasks.length > 0 ? (
          activeTasks.map((task, index) =>
            renderRow(task, index, activeTasks.length),
          )
        ) : (
          <Text style={styles.emptyText}>No active tasks</Text>
        )}
      </View>

      {completedTasks.length > 0 ? (
        <View style={styles.completedSection}>
          <Pressable
            onPress={() => setShowCompleted((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={
              showCompleted ? 'Hide completed' : 'Show completed'
            }
            accessibilityState={{ expanded: showCompleted }}
            style={styles.completedToggle}
          >
            <Text style={styles.completedToggleText}>
              {showCompleted ? 'Hide completed' : 'Show completed'}
            </Text>
          </Pressable>

          {showCompleted ? (
            <View style={styles.completedList}>
              {completedTasks.map((task, index) =>
                renderRow(task, index, completedTasks.length),
              )}
            </View>
          ) : null}
        </View>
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
    fontFamily: sansFontFamily,
    fontSize: 14,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    minHeight: 48,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  checkBtn: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkBox: {
    width: 16,
    height: 16,
    borderRadius: Radius.micro,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxDone: {
    backgroundColor: Palette.pigment,
    borderColor: Palette.pigment,
  },
  titleBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  titleText: {
    fontFamily: sansFontFamily,
    fontSize: 14,
    color: Palette.text,
  },
  titleTextDone: {
    color: Palette.subtleText,
    textDecorationLine: 'line-through',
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
  completedSection: {
    marginTop: 20,
  },
  completedToggle: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingRight: 12,
  },
  completedToggleText: {
    fontFamily: sansFontFamily,
    fontSize: 12,
    color: Palette.subtleText,
  },
  completedList: {
    marginTop: 8,
  },
});
