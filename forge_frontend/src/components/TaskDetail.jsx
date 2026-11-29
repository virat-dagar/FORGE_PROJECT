import { useEffect, useState } from "react";
import { api } from "../api";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
const LABEL_PALETTE = [
  "backend",
  "frontend",
  "ui",
  "auth",
  "perf",
  "core",
  "feature",
  "bug",
  "docs",
  "audit",
];

export default function TaskDetail({
  token,
  task,
  allTasks = [],
  canWrite,
  canAdmin,
  onClose,
  children,
}) {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(toForm(task));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [depIds, setDepIds] = useState(task.dependsOn || []);
  const [depError, setDepError] = useState("");
  const [versions, setVersions] = useState([]);
  const [labels, setLabels] = useState(task.labels || []);
  const [sprint, setSprint] = useState(task.sprint || "");

  // Reset the form only when a different task is opened.
  useEffect(() => {
    setForm(toForm(task));
    setSaved(false);
    setError("");
    setDepIds(task.dependsOn || []);
    setDepError("");
    setLabels(task.labels || []);
    setSprint(task.sprint || "");
  }, [task._id]);

  useEffect(() => {
    api(`/projects/${task.project}/members`, { token })
      .then((d) => setMembers(d.members))
      .catch((e) => setError(e.message));
  }, [task.project]);

  useEffect(() => {
    api(`/tasks/${task._id}/versions`, { token })
      .then((d) => setVersions(d.versions))
      .catch(() => {});
  }, [task._id, task.description]);

  useEffect(() => {
    setForm((current) => ({ ...current, description: task.description || "" }));
  }, [task.description]);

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

  async function changeStatus(status) {
    setError("");
    try {
      await api(`/tasks/${task._id}`, {
        method: "PATCH",
        token,
        body: { status },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveLabels(next) {
    setError("");
    try {
      await api(`/tasks/${task._id}`, {
        method: "PATCH",
        token,
        body: { labels: next },
      });
      setLabels(next);
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleLabel(label) {
    const next = labels.includes(label)
      ? labels.filter((l) => l !== label)
      : [...labels, label].slice(0, 5);
    saveLabels(next);
  }

  async function saveSprint() {
    setError("");
    try {
      await api(`/tasks/${task._id}`, {
        method: "PATCH",
        token,
        body: { sprint },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleDep(id) {
    setDepIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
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

  async function restore(versionId) {
    setError("");
    try {
      await api(`/tasks/${task._id}/versions/${versionId}/restore`, {
        method: "POST",
        token,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <aside className="drawer">
      <div className="drawer-header">
        <span className="task-key">{task.key}</span>
        <button onClick={onClose}>Close</button>
      </div>

      <h3 className="panel-title">{task.title}</h3>

      <div className="panel-status-row">
        <select
          value={task.status}
          disabled={!canWrite}
          onChange={(e) => changeStatus(e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        <span className={`prio prio-${task.priority?.toLowerCase()}`}>
          {task.priority}
        </span>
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

        {canWrite && <button type="submit">Save</button>}
        {saved && <p className="muted">Saved</p>}
        {error && <p className="error">{error}</p>}
      </form>

      <div className="panel-section">
        <label>Labels</label>
        <div className="label-row">
          {LABEL_PALETTE.map((l) => (
            <button
              key={l}
              type="button"
              className={`label label-${l} ${labels.includes(l) ? "label-on" : ""}`}
              disabled={!canWrite}
              onClick={() => toggleLabel(l)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <label>Sprint</label>
        <div className="sprint-row">
          <input
            value={sprint}
            placeholder="e.g. Sprint 4"
            disabled={!canWrite}
            onChange={(e) => setSprint(e.target.value)}
          />
          {canWrite && (
            <button type="button" onClick={saveSprint}>
              Set
            </button>
          )}
        </div>
      </div>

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
        {allTasks.length <= 1 && (
          <span className="muted">No other tasks yet.</span>
        )}
      </div>
      {canAdmin && allTasks.length > 1 && (
        <button type="button" onClick={saveDeps}>
          Save dependencies
        </button>
      )}
      {depError && <p className="error">{depError}</p>}

      <div className="history">
        <h4>History</h4>
        {versions.length === 0 && <p className="muted">No earlier versions.</p>}
        {versions.map((version) => (
          <div key={version._id} className="version">
            <div className="muted">
              {version.editorName} ·{" "}
              {new Date(version.createdAt).toLocaleString()}
            </div>
            <div className="version-text">
              {version.description || <em>(empty)</em>}
            </div>
            {canWrite && (
              <button className="link" onClick={() => restore(version._id)}>
                Restore
              </button>
            )}
          </div>
        ))}
      </div>
      {children}
    </aside>
  );
}
