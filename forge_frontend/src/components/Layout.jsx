import { useEffect, useRef } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NotificationBell from "./NotificationBell";

export default function Layout() {
  const { token, user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const searchRef = useRef(null);

  // ⌘K / Ctrl+K focuses the search field. Search itself is not built yet.
  useEffect(() => {
    function onKey(e) {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const initials = (user?.name || "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="workspace">
          <div className="workspace-mark">F</div>
          <div>
            <div className="workspace-name">Forge</div>
            <div className="muted">Workspace</div>
          </div>
        </div>

        <div className="nav-group-label">Workspace</div>
        <nav className="nav">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/projects">Projects</NavLink>
        </nav>

        <div className="sidebar-foot">
          <div className="avatar small">{initials}</div>
          <div>
            <div className="user-name">{user?.name}</div>
            <div className="muted">{user?.email}</div>
          </div>
          <button
            className="link"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="search">
            <input ref={searchRef} placeholder="Search Forge…" />
            <kbd>ctrl k</kbd>
          </div>
          <div className="spacer" />
          <button className="icon-btn" onClick={toggle} title="Toggle theme">
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <NotificationBell
            token={token}
            onOpenProject={(id) => navigate(`/projects/${id}`)}
          />
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
