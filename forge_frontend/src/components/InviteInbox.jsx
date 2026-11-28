import { useEffect, useState } from "react";
import { api } from "../api";

export default function InviteInbox({ token, onResponded }) {
  const [invites, setInvites] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const d = await api("/projects/invites", { token });
      setInvites(d.invites);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function respond(id, action) {
    setError("");
    try {
      await api(`/projects/invites/${id}`, {
        method: "POST",
        token,
        body: { action },
      });
      setInvites((prev) => prev.filter((i) => i._id !== id));
      if (action === "ACCEPT" && onResponded) onResponded();
    } catch (err) {
      setError(err.message);
    }
  }

  if (invites.length === 0 && !error) return null;

  return (
    <section className="inbox">
      <h3>Invitations</h3>
      {invites.map((i) => (
        <div key={i._id} className="invite-row">
          <div>
            <strong>{i.project?.name}</strong>
            <div className="muted">Role: {i.role}</div>
          </div>
          <div className="invite-actions">
            <button onClick={() => respond(i._id, "ACCEPT")}>Accept</button>
            <button
              className="link danger"
              onClick={() => respond(i._id, "DECLINE")}
            >
              Decline
            </button>
          </div>
        </div>
      ))}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
