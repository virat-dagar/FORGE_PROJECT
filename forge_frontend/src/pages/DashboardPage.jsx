import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { token, user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/overview", { token })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [token]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading overview…</p>;

  const now = Date.now();
  const overdue = data.myTasks
    .filter(
      (t) =>
        t.status !== "DONE" && t.dueDate && new Date(t.dueDate).getTime() < now,
    )
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const open = data.myTasks.filter((t) => t.status !== "DONE");
  const inProgress = data.myTasks.filter((t) => t.status === "IN_PROGRESS");

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>

      <div className="stats">
        <div className="stat">
          <div className="muted">Projects</div>
          <div className="stat-value">{data.totals.projects}</div>
        </div>
        <div className="stat">
          <div className="muted">Overall progress</div>
          <div className="stat-value">{data.overallPercent}%</div>
        </div>
        <div className="stat">
          <div className="muted">My open tasks</div>
          <div className="stat-value">{open.length}</div>
        </div>
        <div className="stat">
          <div className="muted">Overdue</div>
          <div
            className="stat-value"
            style={{ color: overdue.length ? "var(--danger)" : undefined }}
          >
            {overdue.length}
          </div>
        </div>
      </div>

      <section className="section">
        <h2>My tasks</h2>
        {data.myTasks.length === 0 && (
          <p className="muted">Nothing assigned to you.</p>
        )}
        {data.myTasks.map((t) => (
          <Link key={t._id} to={`/projects/${t.project}`} className="list-row">
            <span className="muted">{t.key}</span>
            <span>{t.title}</span>
            <span className="muted">{t.projectName}</span>
            <span className="pill">{t.status.replace("_", " ")}</span>
          </Link>
        ))}
      </section>

      <section className="section">
        <h2>Projects</h2>
        {data.projects.length === 0 && (
          <p className="muted">No projects yet.</p>
        )}
        {data.projects.map((p) => {
          const pct = p.totalCount
            ? Math.round((p.doneCount / p.totalCount) * 100)
            : 0;
          return (
            <Link key={p._id} to={`/projects/${p._id}`} className="list-row">
              <span>{p.name}</span>
              <div className="progress">
                <span style={{ width: `${pct}%` }} />
              </div>
              <span className="muted">
                {p.doneCount}/{p.totalCount} done · {p.memberCount} members
              </span>
            </Link>
          );
        })}
      </section>

      <section className="section">
        <h2>Recent activity</h2>
        {data.activity.length === 0 && (
          <p className="muted">No activity yet.</p>
        )}
        {data.activity.map((a) => (
          <div key={a._id} className="list-row">
            <span>{a.summary}</span>
            <span className="muted">
              {new Date(a.createdAt).toLocaleString()}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
