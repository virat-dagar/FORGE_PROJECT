import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import InviteInbox from "../components/InviteInbox";

export default function ProjectsPage() {
  const { token } = useAuth();
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function load() {
    api("/projects", { token })
      .then((d) => setProjects(d.projects))
      .catch((e) => setError(e.message));
  }

  useEffect(() => {
    load();
  }, [token]);

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const d = await api("/projects", {
        method: "POST",
        token,
        body: { name },
      });
      setProjects((prev) => [d.project, ...prev]);
      setName("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}" and everything in it?`)) return;
    try {
      await api(`/projects/${p._id}`, { method: "DELETE", token });
      setProjects((prev) => prev.filter((x) => x._id !== p._id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Projects</h1>

      <InviteInbox token={token} onResponded={load} />

      <form onSubmit={create} className="inline">
        <input
          placeholder="New project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit">Create</button>
      </form>

      {error && <p className="error">{error}</p>}

      <div className="project-cards">
        {projects.map((p) => (
          <div key={p._id} className="project-card">
            <Link to={`/projects/${p._id}`} className="project-card-link">
              <strong>{p.name}</strong>
              <span className="muted">{p.description || "No description"}</span>
            </Link>
            {p.totalCount > 0 && (
              <div className="project-progress">
                <div className="progress">
                  <span style={{ width: `${Math.round((p.doneCount / p.totalCount) * 100)}%` }} />
                </div>
                <span className="muted">{p.doneCount}/{p.totalCount} done</span>
              </div>
            )}
            <div className="project-card-foot">
              <span className={`badge badge-${p.myRole?.toLowerCase()}`}>
                {p.myRole}
              </span>
              {p.myRole === "OWNER" && (
                <button className="link danger" onClick={() => remove(p)}>
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
        {projects.length === 0 && <p className="muted">No projects yet.</p>}
      </div>
    </div>
  );
}
