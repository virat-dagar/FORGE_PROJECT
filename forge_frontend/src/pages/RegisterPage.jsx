import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
export default function RegisterPage() {
  const { login } = useAuth(),
    n = useNavigate(),
    [form, setForm] = useState({ name: "", email: "", password: "" }),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const d = await api("/auth/register", { method: "POST", body: form });
      login(d.token);
      n("/");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="auth-page">
      <div className="brand">FORGE</div>
      <h1>Create account</h1>
      <form onSubmit={submit} className="auth-form">
        {["name", "email", "password"].map((k) => (
          <input
            key={k}
            type={k === "password" ? "password" : "text"}
            placeholder={
              k === "password"
                ? "Password (6+ characters)"
                : k[0].toUpperCase() + k.slice(1)
            }
            value={form[k]}
            onChange={(e) => setForm({ ...form, [k]: e.target.value })}
          />
        ))}
        <button>Register</button>
      </form>
      {error && <p className="error">{error}</p>}
      <Link to="/login" className="muted">
        Have an account? Log in
      </Link>
    </div>
  );
}
