"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useShallow } from "zustand/react/shallow";
import { CheckIcon, CloseIcon } from "@minifocus/ui";
import { useAppStore, type TaskItem } from "@/lib/store";

export function TasksPage() {
  const { tasks, addTask, toggleTask, deleteTask, setSelectedTaskId, setView } =
    useAppStore(
      useShallow((s) => ({
        tasks: s.tasks,
        addTask: s.addTask,
        toggleTask: s.toggleTask,
        deleteTask: s.deleteTask,
        setSelectedTaskId: s.setSelectedTaskId,
        setView: s.setView,
      })),
    );

  const [newTask, setNewTask] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  const activeTasks = useMemo(
    () => tasks.filter((task) => !task.completed),
    [tasks],
  );
  const completedTasks = useMemo(
    () => tasks.filter((task) => task.completed),
    [tasks],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newTask.trim();
    if (!trimmed) return;
    addTask(trimmed);
    setNewTask("");
  };

  const handleFocusTask = (task: TaskItem) => {
    if (task.completed) return;
    setSelectedTaskId(task.id);
    setView("focus");
  };

  const renderRow = (task: TaskItem) => (
    <div key={task.id} className="flat-row">
      <button
        type="button"
        className={`check-btn ${task.completed ? "is-done" : ""}`}
        aria-label={`Toggle ${task.text}`}
        aria-pressed={task.completed}
        onClick={() => toggleTask(task.id)}
      >
        <span className="check-box">
          {task.completed ? <CheckIcon size={11} /> : null}
        </span>
      </button>

      <button
        type="button"
        className={`task-title-btn truncate ${task.completed ? "is-done" : ""}`}
        onClick={() => handleFocusTask(task)}
      >
        {task.text}
      </button>

      <button
        type="button"
        className="icon-btn row-del"
        aria-label={`Delete ${task.text}`}
        onClick={() => deleteTask(task.id)}
      >
        <CloseIcon size={14} />
      </button>
    </div>
  );

  return (
    <section className="col-520" aria-label="Tasks">
      <form className="add-row" onSubmit={handleSubmit}>
        <input
          className="line-input"
          type="text"
          placeholder="Add a task"
          value={newTask}
          onChange={(event) => setNewTask(event.target.value)}
          aria-label="Add a task"
        />
        <button type="submit" className="text-link" style={{ flexShrink: 0 }}>
          Add
        </button>
      </form>

      <div>
        {activeTasks.length > 0 ? (
          activeTasks.map(renderRow)
        ) : (
          <div className="subtle" style={{ padding: "20px 0", fontSize: "13px" }}>
            No active tasks
          </div>
        )}
      </div>

      {completedTasks.length > 0 && (
        <div style={{ marginTop: "20px" }}>
          <button
            type="button"
            className="text-link is-subtle"
            aria-expanded={showCompleted}
            onClick={() => setShowCompleted((prev) => !prev)}
          >
            {showCompleted ? "Hide completed" : "Show completed"}
          </button>
          {showCompleted && (
            <div style={{ marginTop: "8px" }}>
              {completedTasks.map(renderRow)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
