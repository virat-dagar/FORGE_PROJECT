import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
export default function DashboardPage() {
  const { token, user } = useAuth(),
    [rows, setRows] = useState([]);
  useEffect(() => {
    (async () => {
      const { projects } = await api("/projects", { token });
      setRows(
        await Promise.all(
          projects.map(async (project) => ({
            project,
            tasks: (await api(`/projects/${project._id}/tasks`, { token }))
              .tasks,
          })),
        ),
      );
    })().catch(() => {});
  }, [token]);
  const all = rows.flatMap((r) => r.tasks.map((t) => ({ ...t, p: r.project }))),
    open = all.filter((t) => t.status !== "DONE"),
    mine = open.filter((t) => t.assignee === user?._id);
  return (
    <div>
      <h1 className="page-title">Dashboard</h1>
      <div className="stats">
        {[
          ["Projects", rows.length],
          ["Open tasks", open.length],
          [
            "In progress",
            open.filter((t) => t.status === "IN_PROGRESS").length,
          ],
          [
            "Overdue",
            open.filter((t) => t.dueDate && new Date(t.dueDate) < Date.now())
              .length,
          ],
        ].map(([a, b]) => (
          <div className="stat" key={a}>
            <div className="muted">{a}</div>
            <div className="stat-value">{b}</div>
          </div>
        ))}
      </div>
      <section className="section">
        <h2>My tasks</h2>
        {mine.map((t) => (
          <Link className="list-row" key={t._id} to={`/projects/${t.p._id}`}>
            <span>{t.title}</span>
            <span className="muted">{t.p.name}</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
