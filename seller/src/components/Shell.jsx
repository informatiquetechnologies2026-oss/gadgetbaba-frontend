import { NavLink, Navigate, Outlet } from "react-router-dom";
import { USE_MOCK } from "../api/config";
import { useAuth } from "../context/Auth";

const links = [
  ["/", "Dashboard"],
  ["/products", "Products"],
  ["/orders", "Orders"],
  ["/sales", "Sales"],
  ["/categories", "Category requests"],
  ["/kyc", "KYC"],
  ["/profile", "Profile"],
];

function accountPill(vendor, active) {
  if (active) return ["good", "Store active"];
  if (!vendor) return ["wait", "Loading"];
  if (vendor.kycStatus === "approved") return ["bad", "Store paused"];
  if (vendor.kycStatus === "rejected") return ["bad", "KYC rejected"];
  if (vendor.kycStatus === "correction_required") return ["wait", "KYC correction needed"];
  if (vendor.kycStatus === "pending") return ["wait", "KYC in review"];
  return ["wait", "KYC not submitted"];
}

export default function Shell() {
  const { user, vendor, active, flash, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const [tone, text] = accountPill(vendor, active);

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
            <strong>{vendor?.storeName || "Your store"}</strong>
            <span>{user.name}</span>
          </div>
          <div className="top__pills">
            {USE_MOCK ? <span className="pill pill--mute" title="No backend URL is set. Data comes from the in-browser mock API.">Demo data</span> : null}
            <span className={`pill pill--${tone}`}>{text}</span>
          </div>
        </header>
        {flash ? <p className={`flash flash--${flash.tone}`}>{flash.text}</p> : null}
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
