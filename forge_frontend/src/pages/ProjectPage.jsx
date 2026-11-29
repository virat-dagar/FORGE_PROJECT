import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { connectSocket } from "../socket";
import { useAuth } from "../context/AuthContext";
import MembersPanel from "../components/MembersPanel";
import TaskDetail from "../components/TaskDetail";
import ActivityFeed from "../components/ActivityFeed";
import CommentsPanel from "../components/CommentsPanel";

const COLUMNS = ["TODO", "IN_PROGRESS", "DONE"];

export default function ProjectPage() {
  const { projectId } = useParams();
  const { token, user } = useAuth();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [activity, setActivity] = useState([]);
  const [comments, setComments] = useState([]);
  const [projectMembers, setProjectMembers] = useState([]);
  const [present, setPresent] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [newTask, setNewTask] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterAssignee, setFilterAssignee] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [sortBy, setSortBy] = useState("position");
  const [sortDir, setSortDir] = useState("asc");
  const [editingProject, setEditingProject] = useState(false);
  const [draftDescription, setDraftDescription] = useState("");

  // Load the project and its data
  useEffect(() => {
    setSelectedTaskId(null);
    setError("");
    api(`/projects/${projectId}`, { token })
      .then((d) => setProject({ ...d.project, myRole: d.myRole }))
      .catch((e) => setError(e.message));
    api(`/projects/${projectId}/tasks`, { token })
      .then((d) => setTasks(d.tasks))
      .catch((e) => setError(e.message));
    api(`/projects/${projectId}/activity?limit=50`, { token })
      .then((d) => setActivity(d.activity))
      .catch((e) => setError(e.message));
    api(`/projects/${projectId}/members`, { token })
      .then((d) =>
        setProjectMembers(
          d.members.map((m) => ({ _id: m.user._id, name: m.user.name })),
        ),
      )
      .catch((e) => setError(e.message));
  }, [projectId, token]);

  // Live room: tasks, comments, activity, presence
  useEffect(() => {
    const socket = connectSocket(token);

    socket.on("connect_error", (err) =>
      setError("Live connection: " + err.message),
    );
    socket.on("connect", () => {
      socket.emit("project:join", projectId, (ack) => {
        if (!ack.ok) setError(ack.message);
      });
    });

    socket.on("TASK_CREATED", ({ task }) =>
      setTasks((prev) =>
        prev.some((t) => t._id === task._id) ? prev : [...prev, task],
      ),
    );
    socket.on("TASK_UPDATED", ({ task }) =>
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t))),
    );
    socket.on("TASK_DELETED", ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      setSelectedTaskId((cur) => (cur === taskId ? null : cur));
    });
    socket.on("COMMENT_CREATED", ({ comment }) =>
      setComments((prev) =>
        prev.some((c) => c._id === comment._id) ? prev : [...prev, comment],
      ),
    );
    socket.on("COMMENT_UPDATED", ({ comment }) =>
      setComments((prev) =>
        prev.map((c) => (c._id === comment._id ? comment : c)),
      ),
    );
    socket.on("ACTIVITY_CREATED", ({ activity: entry }) =>
      setActivity((prev) =>
        prev.some((a) => a._id === entry._id)
          ? prev
          : [entry, ...prev].slice(0, 100),
      ),
    );
    socket.on("PRESENCE_UPDATED", ({ users }) => setPresent(users));

    return () => {
      socket.emit("project:leave", projectId);
      socket.disconnect();
      setPresent([]);
    };
  }, [projectId, token]);

  // Comments for the open task
  useEffect(() => {
    if (!selectedTaskId) {
      setComments([]);
      return;
    }
    api(`/tasks/${selectedTaskId}/comments`, { token })
      .then((d) => setComments(d.comments))
      .catch((e) => setError(e.message));
  }, [token, selectedTaskId]);

  if (!project) {
    return error ? (
      <p className="error">{error}</p>
    ) : (
      <p className="muted">Loading project…</p>
    );
  }

  const myRole = project.myRole;
  const canWrite = myRole !== "VIEWER";
  const canDeleteTasks = myRole === "OWNER" || myRole === "ADMIN";
  const selectedTask = tasks.find((t) => t._id === selectedTaskId);
  const doneCount = tasks.filter((t) => t.status === "DONE").length;
  const progressPct = tasks.length
    ? Math.round((doneCount / tasks.length) * 100)
    : 0;

  function matchesFilters(t) {
    if (
      search.trim() &&
      !t.title.toLowerCase().includes(search.trim().toLowerCase())
    )
      return false;
    if (filterAssignee === "__none__" && t.assignee) return false;
    if (
      filterAssignee &&
      filterAssignee !== "__none__" &&
      t.assignee !== filterAssignee
    )
      return false;
    if (filterPriority && t.priority !== filterPriority) return false;
    if (filterStatus && t.status !== filterStatus) return false;
    return true;
  }

  const PRIORITY_RANK = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

  function sortTasks(list) {
    const copy = [...list];
    if (sortBy === "priority") {
      copy.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
    } else if (sortBy === "due") {
      copy.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
    } else if (sortBy === "title") {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      copy.sort((a, b) => a.position - b.position);
    }
    if (sortDir === "desc") {
      const dated = copy.filter((t) => sortBy !== "due" || t.dueDate);
      const undated = copy.filter((t) => sortBy === "due" && !t.dueDate);
      copy.length = 0;
      copy.push(...dated.reverse(), ...undated);
    }
    return copy;
  }

  function blockersOf(task) {
    return task.dependsOn
      .map((id) => tasks.find((t) => t._id === id))
      .filter((d) => d && d.status !== "DONE");
  }

  async function createTask(e) {
    e.preventDefault();
    if (!newTask.trim()) return;
    setError("");
    try {
      await api(`/projects/${projectId}/tasks`, {
        method: "POST",
        token,
        body: { title: newTask },
      });
      setNewTask("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function setStatus(taskId, status) {
    setError("");
    try {
      await api(`/tasks/${taskId}`, {
        method: "PATCH",
        token,
        body: { status },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveProjectDescription() {
    setError("");
    try {
      const d = await api(`/projects/${projectId}`, {
        method: "PATCH",
        token,
        body: { description: draftDescription },
      });
      setProject((p) => ({ ...p, description: d.project.description }));
      setEditingProject(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function moveTask(taskId, direction) {
    setError("");
    try {
      await api(`/tasks/${taskId}/move`, {
        method: "POST",
        token,
        body: { direction },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function requestDelete(task) {
    setError("");
    try {
      const d = await api(`/tasks/${task._id}/dependents`, { token });
      if (d.dependents.length === 0) {
        if (!window.confirm(`Delete "${task.title}"?`)) return;
        await runDelete(task._id, null);
      } else {
        setPendingDelete({ task, dependents: d.dependents });
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function runDelete(taskId, mode) {
    setError("");
    try {
      const query = mode ? `?mode=${mode}` : "";
      await api(`/tasks/${taskId}${query}`, { method: "DELETE", token });
      setPendingDelete(null);
      if (selectedTaskId === taskId) setSelectedTaskId(null);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="project-head">
        <nav className="breadcrumb">
          <Link to="/projects">Projects</Link>
          <span>/</span>
          <span className="breadcrumb-current">{project.name}</span>
        </nav>

        <div className="project-title-row">
          <div className="project-title">
            <h2>{project.name}</h2>
            {editingProject ? (
              <div className="description-edit">
                <textarea
                  rows={2}
                  value={draftDescription}
                  placeholder="Describe this project"
                  onChange={(e) => setDraftDescription(e.target.value)}
                />
                <div className="delete-actions">
                  <button onClick={saveProjectDescription}>Save</button>
                  <button className="link" onClick={() => setEditingProject(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <p className="muted">
                {project.description || "No description yet."}{" "}
                {(myRole === "OWNER" || myRole === "ADMIN") && (
                  <button
                    className="link"
                    onClick={() => {
                      setDraftDescription(project.description || "");
                      setEditingProject(true);
                    }}
                  >
                    Edit
                  </button>
                )}
              </p>
            )}
          </div>
          <span className={`badge badge-${myRole?.toLowerCase()}`}>
            {myRole}
          </span>
        </div>

        <div className="project-stats">
          <div className="project-progress-block">
            <div className="progress-label">
              <span className="muted">Progress</span>
              <span>{progressPct}%</span>
            </div>
            <div className="progress">
              <span style={{ width: `${progressPct}%` }} />
            </div>
            <span className="muted">
              {doneCount} of {tasks.length} tasks done
            </span>
          </div>
          <div className="presence">
            {present.map((u) => (
              <span key={u._id} className="avatar" title={u.name}>
                {u.name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="board-toolbar">
        <div className="toolbar-row">
        <input
          className="toolbar-search"
          placeholder="Search tasks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          value={filterAssignee}
          onChange={(e) => setFilterAssignee(e.target.value)}
        >
          <option value="">All assignees</option>
          <option value="__none__">Unassigned</option>
          {projectMembers.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
        >
          <option value="">All priorities</option>
          <option value="LOW">LOW</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HIGH">HIGH</option>
          <option value="URGENT">URGENT</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="TODO">TODO</option>
          <option value="IN_PROGRESS">IN PROGRESS</option>
          <option value="DONE">DONE</option>
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="position">Sort: Position</option>
          <option value="priority">Sort: Priority</option>
          <option value="due">Sort: Due date</option>
          <option value="title">Sort: Title</option>
        </select>
        <select value={sortDir} onChange={(e) => setSortDir(e.target.value)}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
        {(search || filterAssignee || filterPriority || filterStatus) && (
          <button
            className="link"
            onClick={() => {
              setSearch("");
              setFilterAssignee("");
              setFilterPriority("");
              setFilterStatus("");
            }}
          >
            Clear
          </button>
        )}
        </div>
        {canWrite && (
          <form onSubmit={createTask} className="toolbar-add">
            <input placeholder="New task title" value={newTask} onChange={(e) => setNewTask(e.target.value)} />
            <button type="submit" className="primary">+ Issue</button>
          </form>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      {pendingDelete && (
        <div className="delete-box">
          <p>
            <strong>"{pendingDelete.task.title}"</strong> is a dependency for{" "}
            {pendingDelete.dependents.length} task
            {pendingDelete.dependents.length > 1 ? "s" : ""}:
          </p>
          <ul>
            {pendingDelete.dependents.map((d) => (
              <li key={d._id}>{d.title}</li>
            ))}
          </ul>
          <div className="delete-actions">
            <button onClick={() => runDelete(pendingDelete.task._id, "unlink")}>
              Unlink them and delete this task
            </button>
            <button
              className="danger-btn"
              onClick={() => runDelete(pendingDelete.task._id, "cascade")}
            >
              Delete this task and its dependents
            </button>
            <button className="link" onClick={() => setPendingDelete(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="project-layout">
        <div className="main-col">
          <div className="board">
            {COLUMNS.map((col) => {
              const list = sortTasks(tasks.filter((t) => t.status === col && matchesFilters(t)));
              return (
                <div key={col} className="column">
                  <div className="column-head">
                    <span className={`status-dot status-${col.toLowerCase()}`} />
                    <h3>{col.replace("_", " ")}</h3>
                    <span className="column-count">{tasks.filter((t) => t.status === col).length}</span>
                  </div>
                  {list.map((t, i) => {
                    const blockers = blockersOf(t);
                    return (
                      <div
                        key={t._id}
                        className={`task ${t._id === selectedTaskId ? "task-selected" : ""}`}
                        onClick={() => setSelectedTaskId(t._id)}
                      >
                        <div className="task-key">{t.key}</div>
                        <div>{t.title}</div>
                        <div className="task-meta">
                          <span
                            className={`prio prio-${t.priority?.toLowerCase()}`}
                          >
                            {t.priority}
                          </span>
                          {t.dueDate && (
                            <span className="muted">
                              Due {new Date(t.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        {t.labels?.length > 0 && (
                          <div className="label-row">
                            {t.labels.map((label) => (
                              <span key={label} className={`label label-${label}`}>{label}</span>
                            ))}
                          </div>
                        )}
                        <div className="card-foot">
                          {t.assignee ? (
                            <span className="avatar small" title={projectMembers.find((m) => m._id === t.assignee)?.name || "Assignee"}>
                              {(projectMembers.find((m) => m._id === t.assignee)?.name || "?")
                                .split(" ")
                                .map((w) => w[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </span>
                          ) : (
                            <span className="muted">Unassigned</span>
                          )}
                          {t.dependsOn?.length > 0 && (
                            <span className="muted">
                              {t.dependsOn.length} {t.dependsOn.length === 1 ? "dep" : "deps"}
                            </span>
                          )}
                        </div>
                        {blockers.length > 0 && (
                          <div className="blocked-by">
                            Blocked by:{" "}
                            {blockers.map((d) => d.title).join(", ")}
                          </div>
                        )}
                        <select
                          value={t.status}
                          disabled={!canWrite}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setStatus(t._id, e.target.value)}
                        >
                          {COLUMNS.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                        {canWrite && (
                          <div className="move-row">
                            <button
                              className="link"
                              disabled={i === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveTask(t._id, "UP");
                              }}
                            >
                              ↑
                            </button>
                            <button
                              className="link"
                              disabled={i === list.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveTask(t._id, "DOWN");
                              }}
                            >
                              ↓
                            </button>
                          </div>
                        )}
                        {canDeleteTasks && (
                          <button
                            className="link danger"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDelete(t);
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <div className="side-col">
          <MembersPanel
            token={token}
            projectId={projectId}
            myRole={myRole}
            myId={user?._id}
          />
          <ActivityFeed items={activity} />
        </div>

        {selectedTask && (
          <div className="detail-col">
            <TaskDetail
              key={selectedTask._id}
              token={token}
              task={selectedTask}
              allTasks={tasks}
              canWrite={canWrite}
              canAdmin={canDeleteTasks}
              onClose={() => setSelectedTaskId(null)}
            >
              <CommentsPanel
                token={token}
                taskId={selectedTask._id}
                comments={comments}
                myId={user?._id}
                canWrite={canWrite}
              />
            </TaskDetail>
          </div>
        )}
      </div>
    </div>
  );
}
