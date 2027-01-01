import { NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { FaBook, FaBriefcase, FaChartBar, FaCommentDots, FaHome, FaMicrophoneAlt } from "react-icons/fa";
import ErrorBoundary from "./ErrorBoundary";
import { clearSession, getUser, isLoggedIn } from "../lib/session";

const LINKS = [
  ["/dashboard", "Dashboard", FaHome],
  ["/applications", "Applications", FaBriefcase],
  ["/assistant", "AI assistant", FaCommentDots],
  ["/interviews", "Interviews", FaMicrophoneAlt],
  ["/knowledge", "Knowledge", FaBook],
  ["/quality", "AI quality", FaChartBar],
];

// The frame around every private page. Visitors without a login go to /login.
function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!isLoggedIn()) return <Navigate to="/login" replace />;
  const user = getUser();

  const logout = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <div className="app">
      <aside className="app-side">
        <div className="app-brand">Tracktern AI</div>
        <nav aria-label="Main">
          {LINKS.map(([to, label, Icon]) => (
            <NavLink key={to} to={to}>
              <Icon aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="app-account">
          <div>
            <strong>{user?.name}</strong>
            <span>{user?.email}</span>
          </div>
          <button type="button" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>
      <main className="app-main">
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default Layout;
