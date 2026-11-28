import { useEffect, useState } from "react";
import { api } from "../api";

const ROLES = ["ADMIN", "MEMBER", "VIEWER"];

export default function MembersPanel({ token, projectId, myRole, myId }) {
  const [members, setMembers] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MEMBER");
  const [error, setError] = useState("");

  const canManage = myRole === "OWNER" || myRole === "ADMIN";

  async function load() {
    try {
      const data = await api(`/projects/${projectId}/members`, { token });
      setMembers(data.members);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function invite(e) {
    e.preventDefault();
    setError("");
    try {
      await api(`/projects/${projectId}/members`, {
        method: "POST",
        token,
        body: { email, role },
      });
      setEmail("");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(userId) {
    setError("");
    try {
      await api(`/projects/${projectId}/members/${userId}`, {
        method: "DELETE",
        token,
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <aside className="members">
      <h3>Members</h3>

      <ul>
        {members.map((m) => {
          const isOwnerRow = m.role === "OWNER";
          const isMe = m.user?._id === myId;
          return (
            <li key={m._id} className="member">
              <div>
                <div>
                  {m.user?.name}
                  {isMe && <span className="muted"> (you)</span>}
                </div>
                <div className="muted">{m.user?.email}</div>
              </div>
              <span className={`badge badge-${m.role.toLowerCase()}`}>
                {m.role}
              </span>
              {canManage && !isOwnerRow && !isMe && (
                <button
                  className="link danger"
                  onClick={() => remove(m.user._id)}
                >
                  Remove
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {canManage && (
        <form onSubmit={invite} className="invite">
          <input
            type="email"
            placeholder="Invite by email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button type="submit">Invite</button>
        </form>
      )}

      {error && <p className="error">{error}</p>}
    </aside>
  );
}
