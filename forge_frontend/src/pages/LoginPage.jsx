import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
export default function LoginPage() {
  const { login } = useAuth(),
    n = useNavigate(),
    [form, setForm] = useState({ email: "", password: "" }),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const d = await api("/auth/login", { method: "POST", body: form });
      login(d.token);
      n("/");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="auth-page">
      <div className="brand">FORGE</div>
      <h1>Log in</h1>
      <form onSubmit={submit} className="auth-form">
        <input
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <button>Log in</button>
      </form>
      {error && <p className="error">{error}</p>}
      <Link to="/register" className="muted">
        No account? Register
      </Link>
    </div>
  );
}
