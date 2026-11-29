import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const d = await api("/auth/register", { method: "POST", body: form });
      login(d.token);
      navigate("/");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="login-shell">
      <aside className="login-hero">
        <div className="login-brand">
          <span className="workspace-mark">F</span>
          <span>Forge</span>
        </div>
        <span className="login-badge">Collaborative engineering workspace</span>
        <h1>
          Start building.
          <br />
          <span className="login-accent">Together, from day one.</span>
        </h1>
        <p className="muted">
          Create a workspace, invite your team, and track every task,
          dependency, and decision in one place.
        </p>
        <ul className="login-features">
          <li>Real-time collaboration</li>
          <li>Task dependencies</li>
          <li>Version history</li>
          <li>Role-based access</li>
        </ul>
      </aside>

      <section className="login-panel">
        <div className="login-form-wrap">
          <h2>Create your account</h2>
          <p className="muted">
            Set up your Forge account and start your first project.
          </p>

          <form onSubmit={submit} className="login-form">
            <label>Name</label>
            <input
              placeholder="Your name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <label>Email</label>
            <input
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <label>Password</label>
            <input
              type="password"
              placeholder="6+ characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button type="submit" className="primary">
              Create account
            </button>
          </form>

          {error && <p className="error">{error}</p>}

          <p className="muted login-switch">
            Have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
