import { useEffect, useState } from "react";
import { api } from "../api";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export default function TaskDetail({ token, task, allTasks = [], canWrite, canAdmin, onClose, children }) {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(toForm(task));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [depIds, setDepIds] = useState(task.dependsOn || []);
  const [depError, setDepError] = useState("");

  // Reset the form only when a different task is opened.
  // Live updates to the same task don't overwrite what the user is typing.
  useEffect(() => {
    setForm(toForm(task));
    setSaved(false);
    setError("");
    setDepIds(task.dependsOn || []);
    setDepError("");
  }, [task._id]);

  useEffect(() => {
    api(`/projects/${task.project}/members`, { token })
      .then((d) => setMembers(d.members))
      .catch((e) => setError(e.message));
  }, [task.project]);

  function toForm(t) {
    return {
      title: t.title,
      description: t.description || "",
      priority: t.priority || "MEDIUM",
      assignee: t.assignee || "",
      dueDate: t.dueDate ? t.dueDate.slice(0, 10) : "",
    };
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    setSaved(false);
    try {
      await api(`/tasks/${task._id}`, {
        method: "PATCH",
        token,
        body: {
          title: form.title,
          description: form.description,
          priority: form.priority,
          assignee: form.assignee || null,
          dueDate: form.dueDate || null,
        },
      });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleDep(id) {
    setDepIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function saveDeps() {
    setDepError("");
    try {
      await api(`/tasks/${task._id}`, {
        method: "PATCH",
        token,
        body: { dependsOn: depIds },
      });
    } catch (err) {
      setDepError(err.message);
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <aside className="drawer">
      <div className="drawer-header">
        <h3>Task</h3>
        <button onClick={onClose}>Close</button>
      </div>

      <form onSubmit={save} className="drawer-body">
        <label>Title</label>
        <input
          value={form.title}
          onChange={set("title")}
          disabled={!canWrite}
        />

        <label>Description</label>
        <textarea
          rows={5}
          value={form.description}
          onChange={set("description")}
          disabled={!canWrite}
        />

        <label>Priority</label>
        <select
          value={form.priority}
          onChange={set("priority")}
          disabled={!canWrite}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <label>Assignee</label>
        <select
          value={form.assignee}
          onChange={set("assignee")}
          disabled={!canWrite}
        >
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.user._id} value={m.user._id}>
              {m.user.name}
            </option>
          ))}
        </select>

        <label>Due date</label>
        <input
          type="date"
          value={form.dueDate}
          onChange={set("dueDate")}
          disabled={!canWrite}
        />

        <label>Depends on</label>
        <div className="dep-list">
          {allTasks
            .filter((t) => t._id !== task._id)
            .map((t) => (
              <label key={t._id} className="dep-item">
                <input
                  type="checkbox"
                  checked={depIds.includes(t._id)}
                  disabled={!canAdmin}
                  onChange={() => toggleDep(t._id)}
                />
                {t.title}
              </label>
            ))}
          {allTasks.length <= 1 && <span className="muted">No other tasks yet.</span>}
        </div>
        {canAdmin && (allTasks.length > 1) && (
          <button type="button" onClick={saveDeps}>Save dependencies</button>
        )}
        {depError && <p className="error">{depError}</p>}

        {canWrite && <button type="submit">Save</button>}
        {saved && <p className="muted">Saved</p>}
        {error && <p className="error">{error}</p>}
      </form>
      {children}
    </aside>
  );
}
