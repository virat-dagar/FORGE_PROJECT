const ICONS = {
  TASK_CREATED: "+",
  TASK_UPDATED: "✎",
  MEMBER_INVITED: "→",
  MEMBER_REMOVED: "←",
  ACCESS_DENIED: "⛔",
  PROJECT_CREATED: "★",
};

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ActivityFeed({ items }) {
  return (
    <aside className="feed">
      <h3>Activity</h3>
      {items.length === 0 && <p className="muted">No activity yet.</p>}
      <ul>
        {items.map((a) => (
          <li
            key={a._id}
            className={`feed-item ${a.action === "ACCESS_DENIED" ? "feed-denied" : ""}`}
          >
            <span className="feed-icon">{ICONS[a.action] || "•"}</span>
            <div>
              <div>{a.summary}</div>
              <div className="muted">{timeAgo(a.createdAt)}</div>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
