import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { referredOrders } from "../../data/account";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import AddressForm from "./AddressForm";

export default function AccountPage() {
  const { section = "profile" } = useParams();
  const navigate = useNavigate();
  const { user, openAuth, logout, updateUser, addresses, addAddress, removeAddress, affiliate, joinAffiliate } = useStore();
  const [form, setForm] = useState(() => ({
    name: user?.name || "",
    email: user?.email || (user?.identity?.includes("@") ? user.identity : ""),
    phone: user?.phone || (user?.identity && !user.identity.includes("@") ? user.identity : ""),
  }));
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || "",
      email: user.email || (user.identity?.includes("@") ? user.identity : ""),
      phone: user.phone || (user.identity && !user.identity.includes("@") ? user.identity : ""),
    });
  }, [user]);

  if (!user) {
    return (
      <main className="shop-page">
        <div className="container narrow">
          <h1 className="page-title">Your account</h1>
          <p className="shop-empty">Login to see your profile, addresses and affiliate dashboard.</p>
          <button className="btn" type="button" onClick={() => openAuth("login", "/account")}>
            Login / Sign Up
          </button>
        </div>
      </main>
    );
  }

  const saveProfile = (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Enter your name.");
      return;
    }
    if (form.phone.trim() && !/^\d{10}$/.test(form.phone.trim())) {
      setError("Mobile number should be 10 digits.");
      return;
    }
    updateUser({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      identity: form.email.trim() || form.phone.trim() || user.identity,
    });
    setError("");
  };

  const link = typeof window !== "undefined" && affiliate ? `${window.location.origin}/?ref=${affiliate.code}` : "";

  return (
    <main className="shop-page">
      <div className="container">
        <h1 className="page-title">Hello, {user.name}</h1>
        <div className="account">
          <nav aria-label="Account">
            <NavLink to="/account/profile" className={({ isActive }) => (isActive || section === "profile" ? "is-on" : "")}>
              Profile
            </NavLink>
            <NavLink to="/account/addresses" className={({ isActive }) => (isActive ? "is-on" : "")}>
              Addresses
            </NavLink>
            <Link to="/orders">Orders</Link>
            <Link to="/wishlist">Wishlist</Link>
            <NavLink to="/account/affiliate" className={({ isActive }) => (isActive ? "is-on" : "")}>
              Affiliate
            </NavLink>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              Logout
            </button>
          </nav>

          <section className="account__panel">
            {section === "addresses" ? (
              <>
                <h2>Saved addresses</h2>
                {addresses.length === 0 ? <p className="hint">No saved address yet.</p> : null}
                <div className="cart-list">
                  {addresses.map((item) => (
                    <article className="address-card" key={item.id}>
                      <span className="pill">{item.label}</span>
                      <strong>{item.name}</strong>
                      <p>
                        {item.line}, {item.city}, {item.state} {item.pin}
                        <br />
                        {item.phone}
                      </p>
                      <button type="button" onClick={() => removeAddress(item.id)}>
                        Remove
                      </button>
                    </article>
                  ))}
                </div>
                {adding ? (
                  <AddressForm onSave={(next) => { addAddress(next); setAdding(false); }} onCancel={() => setAdding(false)} />
                ) : (
                  <button className="btn" type="button" onClick={() => setAdding(true)}>
                    Add address
                  </button>
                )}
              </>
            ) : null}

            {section === "affiliate" ? (
              <>
                <h2>Affiliate</h2>
                {affiliate ? (
                  <>
                    <p className="hint">Joined {affiliate.joinedOn}. Commission on these demo referrals is 3%.</p>
                    <label className="copy-link">
                      Your link
                      <input readOnly value={link} onFocus={(event) => event.target.select()} />
                    </label>
                    <p>
                      Code <strong>{affiliate.code}</strong>
                    </p>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Order</th>
                            <th>Date</th>
                            <th>Item</th>
                            <th>Amount</th>
                            <th>Commission</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {referredOrders.map((row) => (
                            <tr key={row.id}>
                              <td>{row.id}</td>
                              <td>{row.date}</td>
                              <td>{row.item}</td>
                              <td>{formatInr(row.amount)}</td>
                              <td>{formatInr(row.commission)}</td>
                              <td>{row.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <>
                    <p>Share a product link and earn commission when that order is delivered.</p>
                    <button className="btn" type="button" onClick={joinAffiliate}>
                      Join affiliate program
                    </button>
                  </>
                )}
              </>
            ) : null}

            {section !== "addresses" && section !== "affiliate" ? (
              <>
                <h2>Profile</h2>
                <form className="form-grid" onSubmit={saveProfile}>
                  <label>
                    Full name
                    <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
                  </label>
                  <label>
                    Email
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                    />
                  </label>
                  <label>
                    Mobile
                    <input
                      value={form.phone}
                      inputMode="numeric"
                      onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                    />
                  </label>
                  {error ? <p className="auth__error">{error}</p> : null}
                  <button className="btn" type="submit">
                    Save profile
                  </button>
                </form>
              </>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
