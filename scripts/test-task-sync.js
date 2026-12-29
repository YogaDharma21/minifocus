import assert from "node:assert/strict";

function sanitizeTasks(rawTasks) {
  if (!Array.isArray(rawTasks)) return [];
  return rawTasks
    .filter((item) => item && typeof item === "object" && typeof item.id === "string" && typeof item.text === "string")
    .map((item) => {
      const task = {
        id: item.id,
        text: item.text,
        completed: Boolean(item.completed),
      };
      if (typeof item.completedAt === "string") {
        task.completedAt = item.completedAt;
      }
      return task;
    });
}

function createStore(initialState) {
  let state = {
    tasks: [],
    selectedTaskId: null,
    ...initialState,
  };

  const set = (updater) => {
    const patch = typeof updater === "function" ? updater(state) : updater;
    state = { ...state, ...patch };
  };

  const actions = {
    addTask: (id, text) =>
      set((prev) => ({
        tasks: [
          ...prev.tasks,
          { id, text: text.trim(), completed: false },
        ],
      })),

    toggleTask: (id) =>
      set((prev) => {
        let shouldClearSelected = false;
        const tasks = prev.tasks.map((task) => {
          if (task.id !== id) return task;
          const nextCompleted = !task.completed;
          if (nextCompleted && prev.selectedTaskId === id) {
            shouldClearSelected = true;
          }
          const updated = {
            id: task.id,
            text: task.text,
            completed: nextCompleted,
          };
          if (nextCompleted) {
            updated.completedAt = task.completedAt || new Date().toISOString();
          }
          return updated;
        });
        return {
          tasks,
          selectedTaskId: shouldClearSelected ? null : prev.selectedTaskId,
        };
      }),

    deleteTask: (id) =>
      set((prev) => ({
        tasks: prev.tasks.filter((task) => task.id !== id),
        selectedTaskId: prev.selectedTaskId === id ? null : prev.selectedTaskId,
      })),

    migrate: (raw) =>
      set(() => {
        const tasks = sanitizeTasks(raw.tasks);
        const selectedExists = tasks.some((t) => t.id === raw.selectedTaskId && !t.completed);
        return {
          tasks,
          selectedTaskId: selectedExists ? raw.selectedTaskId : null,
        };
      }),
  };

  return {
    getState: () => state,
    actions,
  };
}

// 1. Add flat task
{
  const store = createStore({});
  store.actions.addTask("task-1", "  Write brief  ");
  const state = store.getState();
  assert.deepEqual(state.tasks, [
    { id: "task-1", text: "Write brief", completed: false },
  ]);
}

// 2. Toggle completion sets completedAt and clears selectedTaskId
{
  const store = createStore({
    selectedTaskId: "task-1",
    tasks: [{ id: "task-1", text: "Write brief", completed: false }],
  });

  store.actions.toggleTask("task-1");
  const state = store.getState();
  assert.equal(state.tasks[0].completed, true);
  assert.equal(typeof state.tasks[0].completedAt, "string");
  assert.equal(Number.isNaN(Date.parse(state.tasks[0].completedAt)), false);
  assert.equal(state.selectedTaskId, null);
}

// 3. Unchecking clears completedAt
{
  const store = createStore({
    selectedTaskId: null,
    tasks: [
      {
        id: "task-1",
        text: "Write brief",
        completed: true,
        completedAt: "2026-10-31T10:00:00.000Z",
      },
    ],
  });

  store.actions.toggleTask("task-1");
  const state = store.getState();
  assert.equal(state.tasks[0].completed, false);
  assert.equal("completedAt" in state.tasks[0], false);
}

// 4. Deleting selected task clears selectedTaskId; deleting other task keeps it
{
  const store = createStore({
    selectedTaskId: "task-1",
    tasks: [
      { id: "task-1", text: "Active", completed: false },
      { id: "task-2", text: "Other", completed: false },
    ],
  });

  store.actions.deleteTask("task-2");
  assert.equal(store.getState().selectedTaskId, "task-1");
  assert.equal(store.getState().tasks.length, 1);

  store.actions.deleteTask("task-1");
  assert.equal(store.getState().selectedTaskId, null);
  assert.equal(store.getState().tasks.length, 0);
}

// 5. Migration ignores legacy metadata fields and keeps flat task fields only
{
  const store = createStore({});
  store.actions.migrate({
    selectedTaskId: "task-1",
    tasks: [
      {
        id: "task-1",
        text: "Legacy task",
        completed: false,
        priority: "urgent",
        deadline: "2026-11-01",
        estimatedMinutes: 45,
        subtasks: [{ id: "sub-1", text: "Sub", completed: true }],
      },
      {
        id: "task-2",
        text: "Done legacy",
        completed: true,
        completedAt: "2026-10-30T08:00:00.000Z",
        priority: "low",
      },
    ],
  });

  const state = store.getState();
  assert.deepEqual(state.tasks, [
    { id: "task-1", text: "Legacy task", completed: false },
    {
      id: "task-2",
      text: "Done legacy",
      completed: true,
      completedAt: "2026-10-30T08:00:00.000Z",
    },
  ]);
  assert.equal(state.selectedTaskId, "task-1");
}

console.log("Flat task sync assertions passed.");
