import { NavLink, Navigate, Outlet } from "react-router-dom";
import { USE_MOCK } from "../api/config";
import { useAuth } from "../context/Auth";
import { NAV } from "../nav";
import { label } from "../utils";

export default function Shell() {
  const auth = useAuth();
  if (!auth.user) return <Navigate to="/login" replace />;
  const links = NAV.filter((item) => item.allow(auth));

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <span className="mark">GB</span>
          <div>
            <strong>GadgetBaba</strong>
            <small>Admin</small>
          </div>
        </div>
        <nav className="nav">
          {links.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button className="text-btn" type="button" onClick={auth.logout}>Log out</button>
      </aside>
      <div className="workspace">
        <header className="top">
          <div>
            <strong>{auth.user.name}</strong>
            <span>{auth.user.email}</span>
          </div>
          <div className="row-actions">
            {USE_MOCK ? <span className="pill pill--mute" title="No backend URL is set. Data comes from the in-browser mock API.">Demo data</span> : null}
            <span className="pill pill--wait">{label(auth.user.roleType)}</span>
          </div>
        </header>
        {auth.flash ? <p className={`flash flash--${auth.flash.tone}`} role="status">{auth.flash.text}</p> : null}
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
