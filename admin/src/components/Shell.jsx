import { NavLink, Navigate, Outlet } from "react-router-dom";
import { MODULES } from "../data/roles";
import { useAdmin } from "../context/Store";

export default function Shell() {
  const { state, menus, flash, logout } = useAdmin();
  if (!state.session) return <Navigate to="/login" replace />;
  const links = MODULES.filter(([id]) => menus.includes(id));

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
          {links.map(([id, label, to]) => (
            <NavLink key={id} to={to} end={to === "/"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <button className="text-btn" type="button" onClick={logout}>Log out</button>
      </aside>
      <div className="workspace">
        <header className="top">
          <div>
            <strong>{state.session.name}</strong>
            <span>{state.session.title}</span>
          </div>
          <span className="pill pill--wait">{state.session.title}</span>
        </header>
        {flash ? <p className="flash">{flash}</p> : null}
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
