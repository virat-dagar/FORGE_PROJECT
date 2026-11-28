import { useEffect, useState } from "react";
import { api } from "./api";
import { connectSocket } from "./socket";
import MembersPanel from "./components/MembersPanel";
import TaskDetail from "./components/TaskDetail";
import ActivityFeed from "./components/ActivityFeed";
import CommentsPanel from "./components/CommentsPanel";
import InviteInbox from "./components/InviteInbox";
import NotificationBell from "./components/NotificationBell";

const COLUMNS = ["TODO", "IN_PROGRESS", "DONE"];

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("forge_token"));
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [mode, setMode] = useState("login");
  const [newProject, setNewProject] = useState("");
  const [newTask, setNewTask] = useState("");
  const [activity, setActivity] = useState([]);
  const [comments, setComments] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [present, setPresent] = useState([]);
  const [search, setSearch] = useState("");
  const [filterAssignee, setFilterAssignee] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [projectMembers, setProjectMembers] = useState([]);
  const [notifTick, setNotifTick] = useState(0);

  // Load user and projects once we have a token
  useEffect(() => {
    if (!token) return;
    api("/auth/me", { token })
      .then((d) => setUser(d.user))
      .catch(() => logout());
    api("/projects", { token })
      .then((d) => setProjects(d.projects))
      .catch((e) => setError(e.message));
  }, [token]);

  // Connect for user notifications and join the live room whenever a project opens.
  useEffect(() => {
    if (!token) return;

    const socket = connectSocket(token);

    socket.on("connect_error", (err) =>
      setError("Live connection: " + err.message),
    );

    socket.on("connect", () => {
      if (!project) return;
      socket.emit("project:join", project._id, (ack) => {
        if (!ack.ok) setError(ack.message);
      });
    });

    if (project) {
      api(`/projects/${project._id}/tasks`, { token })
        .then((d) => setTasks(d.tasks))
        .catch((e) => setError(e.message));
    }

    socket.on("TASK_CREATED", ({ task }) => {
      setTasks((prev) =>
        prev.some((t) => t._id === task._id) ? prev : [...prev, task],
      );
    });

    socket.on("TASK_UPDATED", ({ task }) => {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
    });

    socket.on("TASK_DELETED", ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      setSelectedTaskId((cur) => (cur === taskId ? null : cur));
    });

    socket.on("COMMENT_CREATED", ({ comment }) => {
      setComments((prev) =>
        prev.some((c) => c._id === comment._id) ? prev : [...prev, comment],
      );
    });

    socket.on("COMMENT_UPDATED", ({ comment }) => {
      setComments((prev) =>
        prev.map((c) => (c._id === comment._id ? comment : c)),
      );
    });

    socket.on("ACTIVITY_CREATED", ({ activity: entry }) => {
      setActivity((prev) =>
        prev.some((a) => a._id === entry._id)
          ? prev
          : [entry, ...prev].slice(0, 100),
      );
    });

    socket.on("PRESENCE_UPDATED", ({ users }) => setPresent(users));
    socket.on("NOTIFICATION_CREATED", () => setNotifTick((n) => n + 1));

    return () => {
      if (project) socket.emit("project:leave", project._id);
      socket.disconnect();
      setPresent([]);
    };
  }, [token, project]);

  // Activity feed: initial load
  useEffect(() => {
    if (!token || !project) return;
    api(`/projects/${project._id}/activity?limit=50`, { token })
      .then((d) => setActivity(d.activity))
      .catch((e) => setError(e.message));
  }, [token, project]);

  useEffect(() => {
    if (!token || !project) return;
    api(`/projects/${project._id}/members`, { token })
      .then((d) =>
        setProjectMembers(
          d.members.map((m) => ({ _id: m.user._id, name: m.user.name })),
        ),
      )
      .catch((e) => setError(e.message));
  }, [token, project]);

  // Comments for the open task
  useEffect(() => {
    if (!token || !selectedTaskId) {
      setComments([]);
      return;
    }
    api(`/tasks/${selectedTaskId}/comments`, { token })
      .then((d) => setComments(d.comments))
      .catch((e) => setError(e.message));
  }, [token, selectedTaskId]);

  function logout() {
    localStorage.removeItem("forge_token");
    setToken(null);
    setUser(null);
    setProject(null);
    setProjects([]);
    setTasks([]);
  }

  async function handleAuth(e) {
    e.preventDefault();
    setError("");
    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const body =
        mode === "login"
          ? { email: authForm.email, password: authForm.password }
          : authForm;
      const data = await api(path, { method: "POST", body });
      localStorage.setItem("forge_token", data.token);
      setToken(data.token);
    } catch (err) {
      setError(err.message);
    }
  }

  async function createProject(e) {
    e.preventDefault();
    if (!newProject.trim()) return;
    try {
      const data = await api("/projects", {
        method: "POST",
        token,
        body: { name: newProject },
      });
      setProjects((prev) => [data.project, ...prev]);
      setNewProject("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteProject(p) {
    if (!window.confirm(`Delete "${p.name}" and everything in it?`)) return;
    setError("");
    try {
      await api(`/projects/${p._id}`, { method: "DELETE", token });
      setProjects((prev) => prev.filter((x) => x._id !== p._id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTask(e) {
    e.preventDefault();
    if (!newTask.trim()) return;
    setError("");
    try {
      // No local update here. The TASK_CREATED event adds it to the board.
      await api(`/projects/${project._id}/tasks`, {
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

  // Checks for dependents first. With none, confirm and delete. With some, show the choice box.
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

  // Titles of this task's dependencies that are not DONE
  function blockersOf(task) {
    return task.dependsOn
      .map((id) => tasks.find((t) => t._id === id))
      .filter((d) => d && d.status !== "DONE");
  }

  function matchesFilters(t) {
    if (search.trim() && !t.title.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    if (filterAssignee === "__none__" && t.assignee) return false;
    if (filterAssignee && filterAssignee !== "__none__" && t.assignee !== filterAssignee) {
      return false;
    }
    if (filterPriority && t.priority !== filterPriority) return false;
    if (filterStatus && t.status !== filterStatus) return false;
    return true;
  }

  // Login / register screen
  if (!token) {
    return (
      <div className="page narrow">
        <h1>FORGE</h1>
        <form onSubmit={handleAuth} className="card">
          {mode === "register" && (
            <input
              placeholder="Name"
              value={authForm.name}
              onChange={(e) =>
                setAuthForm({ ...authForm, name: e.target.value })
              }
            />
          )}
          <input
            placeholder="Email"
            value={authForm.email}
            onChange={(e) =>
              setAuthForm({ ...authForm, email: e.target.value })
            }
          />
          <input
            type="password"
            placeholder="Password"
            value={authForm.password}
            onChange={(e) =>
              setAuthForm({ ...authForm, password: e.target.value })
            }
          />
          <button type="submit">
            {mode === "login" ? "Log in" : "Register"}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
          >
            {mode === "login"
              ? "Need an account? Register"
              : "Have an account? Log in"}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      </div>
    );
  }

  // Project board
  if (project) {
    const canWrite = project.myRole !== "VIEWER";
    const canDeleteTasks =
      project.myRole === "OWNER" || project.myRole === "ADMIN";
    const selectedTask = tasks.find((t) => t._id === selectedTaskId);

    return (
      <div className="page">
        <header>
          <button
            onClick={() => {
              setProject(null);
              setSelectedTaskId(null);
              setActivity([]);
            }}
          >
            ← Projects
          </button>
          <h2>{project.name}</h2>
          <span className={`badge badge-${project.myRole?.toLowerCase()}`}>
            {project.myRole}
          </span>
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
          <span>{user?.name}</span>
          <NotificationBell
            key={notifTick}
            token={token}
            onOpenProject={(projectId) => {
              const found = projects.find((item) => item._id === projectId);
              if (found) {
                setProject(found);
                setSelectedTaskId(null);
              } else {
                api("/projects", { token })
                  .then((data) => {
                    setProjects(data.projects);
                    const projectFromList = data.projects.find(
                      (item) => item._id === projectId,
                    );
                    if (projectFromList) setProject(projectFromList);
                  })
                  .catch((err) => setError(err.message));
              }
            }}
          />
          <button onClick={logout}>Log out</button>
        </header>

        {canWrite && (
          <form onSubmit={createTask} className="inline">
            <input
              placeholder="New task title"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <button type="submit">Add task</button>
          </form>
        )}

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
              <button
                onClick={() => runDelete(pendingDelete.task._id, "unlink")}
              >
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

        <div className="filter-bar">
          <input
            placeholder="Search tasks"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filterAssignee} onChange={(e) => setFilterAssignee(e.target.value)}>
            <option value="">All assignees</option>
            <option value="__none__">Unassigned</option>
            {projectMembers.map((m) => (
              <option key={m._id} value={m._id}>{m.name}</option>
            ))}
          </select>
          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
            <option value="">All priorities</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="URGENT">URGENT</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="TODO">TODO</option>
            <option value="IN_PROGRESS">IN PROGRESS</option>
            <option value="DONE">DONE</option>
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

        <div className="project-layout">
          <div className="main-col">
            <div className="board">
              {COLUMNS.map((col) => (
                <div key={col} className="column">
                  <h3>{col.replace("_", " ")}</h3>
                  {tasks
                    .filter((t) => t.status === col && matchesFilters(t))
                    .sort((a, b) => a.position - b.position)
                    .map((t, i, arr) => (
                      <div
                        key={t._id}
                        className={`task ${t._id === selectedTaskId ? "task-selected" : ""}`}
                        onClick={() => setSelectedTaskId(t._id)}
                      >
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

                        {blockersOf(t).length > 0 && (
                          <div className="blocked-by">
                            Blocked by:{" "}
                            {blockersOf(t)
                              .map((d) => d.title)
                              .join(", ")}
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
                              disabled={i === arr.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveTask(t._id, "DOWN");
                              }}
                            >
                              ↓
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </div>

          <div className="side-col">
            <MembersPanel
              token={token}
              projectId={project._id}
              myRole={project.myRole}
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

  // Projects list
  return (
    <div className="page">
      <header>
        <h2>FORGE</h2>
        <span>{user?.name}</span>
        <NotificationBell
          key={notifTick}
          token={token}
          onOpenProject={(projectId) => {
            const found = projects.find((item) => item._id === projectId);
            if (found) {
              setProject(found);
              setSelectedTaskId(null);
            } else {
              api("/projects", { token })
                .then((data) => {
                  setProjects(data.projects);
                  const projectFromList = data.projects.find(
                    (item) => item._id === projectId,
                  );
                  if (projectFromList) setProject(projectFromList);
                })
                .catch((err) => setError(err.message));
            }
          }}
        />
        <button onClick={logout}>Log out</button>
      </header>

      <form onSubmit={createProject} className="inline">
        <input
          placeholder="New project name"
          value={newProject}
          onChange={(e) => setNewProject(e.target.value)}
        />
        <button type="submit">Create</button>
      </form>

      <InviteInbox
        token={token}
        onResponded={() =>
          api("/projects", { token })
            .then((d) => setProjects(d.projects))
            .catch(() => {})
        }
      />

      {error && <p className="error">{error}</p>}

      <ul className="projects">
        {projects.map((p) => (
          <li key={p._id} onClick={() => setProject(p)}>
            <strong>{p.name}</strong>
            <span>{p.description}</span>
            {p.myRole === "OWNER" && (
              <button
                className="link danger"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteProject(p);
                }}
              >
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
