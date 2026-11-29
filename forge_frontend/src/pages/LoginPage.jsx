import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const d = await api("/auth/login", { method: "POST", body: form });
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
          Build together.
          <br />
          <span className="login-accent">Ship with confidence.</span>
        </h1>
        <p className="muted">
          Plan, build, and deliver projects with your team in real time. Tasks,
          dependencies, activity, and more, in one place.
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
          <h2>Welcome back to Forge</h2>
          <p className="muted">
            Sign in to your workspace and continue building.
          </p>

          <form onSubmit={submit} className="login-form">
            <label>Email</label>
            <input
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button type="submit" className="primary">
              Sign in
            </button>
          </form>

          {error && <p className="error">{error}</p>}

          <p className="muted login-switch">
            New to Forge? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
