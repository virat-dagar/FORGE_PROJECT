import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { connectSocket } from "../socket";
import { useAuth } from "../context/AuthContext";

export default function OverviewPage() {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("assigned");
  const [online, setOnline] = useState({});

  useEffect(() => {
    api("/overview", { token }).then(setData).catch((e) => setError(e.message));
  }, [token]);

  useEffect(() => {
    if (!data) return;
    const socket = connectSocket(token);
    socket.on("connect", () => {
      socket.emit("overview:watch", data.projects.map((project) => project._id));
    });
    socket.on("PRESENCE_UPDATED", ({ projectId, users }) => {
      setOnline((prev) => ({ ...prev, [projectId]: users.length }));
    });
    return () => socket.disconnect();
  }, [data, token]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading overview…</p>;

  const now = Date.now();
  const openMine = data.myTasks.filter((task) => task.status !== "DONE");
  const overdue = openMine.filter((task) => task.dueDate && new Date(task.dueDate).getTime() < now);
  const list = tab === "assigned" ? data.myTasks : tab === "created" ? data.createdTasks : [...data.myTasks, ...data.createdTasks.filter((created) => !data.myTasks.some((mine) => mine._id === created._id))];
  const pct = data.overallPercent;
  const circumference = 2 * Math.PI * 40;

  return <div>
    <h1 className="page-title">Overview</h1>
    <div className="stats">
      <div className="stat"><div className="muted">Projects</div><div className="stat-value">{data.totals.projects}</div></div>
      <div className="stat"><div className="muted">Open tasks</div><div className="stat-value">{openMine.length}</div></div>
      <div className="stat"><div className="muted">Team online</div><div className="stat-value">{data.totals.online}</div></div>
      <div className="stat"><div className="muted">Overdue</div><div className="stat-value">{overdue.length}</div></div>
    </div>
    <div className="overview-grid">
      <section className="section"><h2>Projects</h2>{data.projects.map((project) => { const share = project.totalCount ? Math.round((project.doneCount / project.totalCount) * 100) : 0; return <Link key={project._id} to={`/projects/${project._id}`} className="list-row"><span>{project.name}</span><div className="progress"><span style={{ width: `${share}%` }} /></div><span className="muted">{share}%</span></Link>; })}</section>
      <section className="section"><h2>Team presence</h2>{data.projects.map((project) => <div key={project._id} className="list-row"><span>{project.name}</span><span className="muted">{online[project._id] ?? project.online} online</span></div>)}</section>
      <section className="section"><h2>Live activity</h2>{data.activity.length === 0 && <p className="muted">No activity yet.</p>}{data.activity.map((activity) => <div key={activity._id} className="list-row"><span>{activity.summary}</span><span className="muted">{new Date(activity.createdAt).toLocaleString()}</span></div>)}</section>
      <section className="section"><div className="tabs"><button className={tab === "assigned" ? "tab active" : "tab"} onClick={() => setTab("assigned")}>Assigned to me</button><button className={tab === "created" ? "tab active" : "tab"} onClick={() => setTab("created")}>Created by me</button><button className={tab === "all" ? "tab active" : "tab"} onClick={() => setTab("all")}>All</button></div>{list.length === 0 && <p className="muted">Nothing here.</p>}{list.map((task) => <Link key={task._id} to={`/projects/${task.project}`} className="list-row"><span className="muted">{task.key}</span><span>{task.title}</span><span className="pill">{task.status.replace("_", " ")}</span></Link>)}</section>
      <section className="section donut-card"><h2>Completion</h2><svg viewBox="0 0 100 100" width="160" height="160"><circle cx="50" cy="50" r="40" fill="none" stroke="var(--surface-2)" strokeWidth="10" /><circle cx="50" cy="50" r="40" fill="none" stroke="var(--accent)" strokeWidth="10" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct / 100)} strokeLinecap="round" transform="rotate(-90 50 50)" /><text x="50" y="55" textAnchor="middle" fontSize="16" fill="var(--text)">{pct}%</text></svg><p className="muted">{data.totals.done} of {data.totals.tasks} tasks done</p></section>
    </div>
  </div>;
}
