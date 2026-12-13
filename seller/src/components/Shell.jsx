import { NavLink, Navigate, Outlet } from "react-router-dom";
import { useSeller } from "../context/Store";
import { accountTone } from "../utils";

const links = [
  ["/", "Dashboard"],
  ["/products", "Products"],
  ["/orders", "Orders"],
  ["/kyc", "KYC"],
  ["/profile", "Profile"],
];

export default function Shell() {
  const { session, shop, flash, logout } = useSeller();
  if (!session || !shop) return <Navigate to="/login" replace />;
  const [tone, label] = accountTone(shop.user);

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <span className="mark">GB</span>
          <div>
            <strong>GadgetBaba</strong>
            <small>Seller portal</small>
          </div>
        </div>
        <nav className="nav">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <button className="text-btn" type="button" onClick={logout}>Log out</button>
      </aside>
      <div className="workspace">
        <header className="top">
          <div>
            <strong>{shop.user.business}</strong>
            <span>{shop.user.name}</span>
          </div>
          <span className={`pill pill--${tone}`}>{label}</span>
        </header>
        {flash ? <p className="flash">{flash}</p> : null}
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
