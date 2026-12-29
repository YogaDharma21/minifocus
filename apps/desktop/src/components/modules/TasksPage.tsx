import React, { useState } from "react";
import { CheckIcon, CloseIcon } from "@minifocus/ui";
import type { TaskItem } from "@minifocus/types";
import { useDesktopStore } from "../../lib/store";

export const TasksPage: React.FC = () => {
  const tasks = useDesktopStore((state) => state.tasks);
  const addTask = useDesktopStore((state) => state.addTask);
  const toggleTask = useDesktopStore((state) => state.toggleTask);
  const deleteTask = useDesktopStore((state) => state.deleteTask);
  const setSelectedTaskId = useDesktopStore((state) => state.setSelectedTaskId);
  const setView = useDesktopStore((state) => state.setView);

  const [draft, setDraft] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  const activeTasks = tasks.filter((t) => !t.completed);
  const doneTasks = tasks.filter((t) => t.completed);

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    addTask(clean);
    setDraft("");
  };

  const handleFocusTask = (task: TaskItem) => {
    if (task.completed) return;
    setSelectedTaskId(task.id);
    setView("FOCUS");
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
        <span className="check-box">{task.completed ? <CheckIcon size={11} /> : null}</span>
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
          aria-label="Add a task"
          value={draft}
          onChange={(ev) => setDraft(ev.target.value)}
        />
        <button type="submit" className="text-link" style={{ flexShrink: 0 }}>
          Add
        </button>
      </form>

      <div>
        {activeTasks.length > 0 ? (
          activeTasks.map(renderRow)
        ) : (
          <div className="subtle" style={{ padding: "20px 0", fontSize: 13 }}>
            No active tasks
          </div>
        )}
      </div>

      {doneTasks.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <button
            type="button"
            className="text-link is-subtle"
            aria-expanded={showCompleted}
            onClick={() => setShowCompleted((open) => !open)}
          >
            {showCompleted ? "Hide completed" : "Show completed"}
          </button>
          {showCompleted && <div style={{ marginTop: 8 }}>{doneTasks.map(renderRow)}</div>}
        </div>
      )}
    </section>
  );
};
