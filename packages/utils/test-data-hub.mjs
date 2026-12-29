import assert from "node:assert/strict";
import { validateBackupJson } from "./src/data-hub.ts";

const mockSessions = [
  {
    id: "s-1",
    date: "2026-10-31T10:00:00.000Z",
    duration: 1500,
    mode: "STOPWATCH",
    taskId: "t-1",
    taskName: "Write spec",
  },
  {
    id: "s-2",
    date: "2026-10-31T11:00:00.000Z",
    duration: 3000,
    mode: "FLOW",
  },
];

const mockTasks = [
  {
    id: "t-1",
    text: "Write spec",
    completed: false,
  },
];

const validPersistJson = JSON.stringify({
  version: 2,
  state: {
    sessions: mockSessions,
  },
});
const persistResult = validateBackupJson(validPersistJson);
assert.equal(persistResult.isValid, true);
assert.equal(Array.isArray(persistResult.data?.sessions), true);

const validTasksJson = JSON.stringify({
  tasks: mockTasks,
});
const tasksResult = validateBackupJson(validTasksJson);
assert.equal(tasksResult.isValid, true);
assert.equal(Array.isArray(tasksResult.data?.tasks), true);

const distractionsOnlyJson = JSON.stringify({
  distractions: [{ id: "d-1", timestamp: "2026-10-31T10:15:00.000Z", category: "social" }],
});
assert.equal(validateBackupJson(distractionsOnlyJson).isValid, false);

const invalidNoData = JSON.stringify({ foo: "bar" });
assert.equal(validateBackupJson(invalidNoData).isValid, false);

const invalidSyntax = "{ invalid json ";
assert.equal(validateBackupJson(invalidSyntax).isValid, false);

console.log("data-hub tests passed.");
