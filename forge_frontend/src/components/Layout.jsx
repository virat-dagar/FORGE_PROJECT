import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NotificationBell from "./NotificationBell";

export default function Layout() {
  const { token, user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">FORGE</div>
        <nav>
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/projects">Projects</NavLink>
        </nav>
        <div className="sidebar-foot muted">{user?.name}</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="spacer" />
          <button className="icon-btn" onClick={toggle} title="Toggle theme">
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <NotificationBell
            token={token}
            onOpenProject={(id) => navigate(`/projects/${id}`)}
          />
          <button
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Log out
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
