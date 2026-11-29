import { useEffect, useState } from "react";
import { api } from "../api";
import { connectSocket } from "../socket";

export default function NotificationBell({ token, onOpenProject }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  async function load() {
    try {
      const data = await api("/notifications", { token });
      setItems(data.notifications);
      setUnread(data.unread);
    } catch {
      // Silent: the bell is secondary to the board.
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(token);
    socket.on("NOTIFICATION_CREATED", () => load());
    return () => socket.disconnect();
  }, [token]);

  async function openItem(notification) {
    if (!notification.readAt) {
      await api(`/notifications/${notification._id}/read`, {
        method: "PATCH",
        token,
      }).catch(() => {});
    }
    setOpen(false);
    load();
    if (onOpenProject) onOpenProject(notification.project);
  }

  async function readAll() {
    await api("/notifications/read-all", { method: "POST", token }).catch(
      () => {},
    );
    load();
  }

  return (
    <div className="bell-wrap">
      <button className="bell" onClick={() => setOpen((value) => !value)}>
        🔔
        {unread > 0 && <span className="bell-badge">{unread}</span>}
      </button>

      {open && (
        <div className="bell-menu">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button className="link" onClick={readAll}>
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 && <p className="muted">Nothing yet.</p>}
          {items.map((notification) => (
            <div
              key={notification._id}
              className={`bell-item ${notification.readAt ? "" : "bell-unread"}`}
              onClick={() => openItem(notification)}
            >
              <div>{notification.summary}</div>
              <div className="muted">
                {new Date(notification.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
