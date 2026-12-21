import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { referredOrders } from "../../data/account";
import { catalog } from "../../data/catalog";
import { affiliateLink, clicksFor, commissionFor } from "../../utils/affiliate";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import AddressForm from "./AddressForm";

export default function AccountPage() {
  const { section = "profile" } = useParams();
  const navigate = useNavigate();
  const { user, openAuth, logout, updateUser, addresses, addAddress, removeAddress, affiliate, joinAffiliate, orders, notify } = useStore();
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
    const emailChanged = form.email.trim() !== (user.email || "");
    updateUser({
      name: form.name.trim(),
      email: form.email.trim(),
      ...(emailChanged ? { emailVerified: false } : {}),
      phone: form.phone.trim(),
      identity: form.email.trim() || form.phone.trim() || user.identity,
    });
    setError("");
  };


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
                  <AffiliateDashboard affiliate={affiliate} orders={orders} notify={notify} />
                ) : (
                  <>
                    <p>Share links to any product. When someone buys through your link within 30 days, you earn commission once the order is delivered and the return window closes.</p>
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
                    {user.email ? (
                      user.emailVerified ? (
                        <small className="verify verify--ok">Verified</small>
                      ) : (
                        <small className="verify">
                          Not verified.{" "}
                          <button type="button" className="text-link" onClick={() => openAuth("verify-email")}>
                            Verify now
                          </button>
                        </small>
                      )
                    ) : null}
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

// Customer API doc: GET /affiliate/dashboard, /affiliate/referrals and POST /affiliate/clicks.
function AffiliateDashboard({ affiliate, orders, notify }) {
  const [productId, setProductId] = useState(catalog[0].id);
  const percent = affiliate.commission || 5;
  const clicks = clicksFor(affiliate.code);
  const live = orders
    .filter((order) => order.referral === affiliate.code)
    .map((order) => ({
      id: order.id,
      date: order.placedOn,
      item: order.items.length > 1 ? `${order.items[0].name} + ${order.items.length - 1} more` : order.items[0]?.name || "",
      amount: order.total,
      commission: commissionFor(order.total, percent),
      status: ["cancelled", "cancel_requested", "returned"].includes(order.status) ? "Cancelled" : order.status === "delivered" ? "Approved" : "Pending",
    }));
  const rows = [...live, ...referredOrders];
  const sum = (status) => rows.filter((row) => row.status === status).reduce((total, row) => total + row.commission, 0);
  const homeLink = affiliateLink("/", affiliate.code);
  const productLink = affiliateLink(`/product/${productId}`, affiliate.code);

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify("Link copied");
    } catch {
      notify("Select the link and copy it");
    }
  };

  return (
    <>
      <p className="hint">
        Joined {affiliate.joinedOn}. Code <strong>{affiliate.code}</strong>. You earn {percent}% of the order value.
      </p>
      <div className="aff-stats">
        <div><span>Link clicks</span><strong>{clicks.length}</strong></div>
        <div><span>Orders</span><strong>{rows.length}</strong></div>
        <div><span>Pending</span><strong>{formatInr(sum("Pending"))}</strong></div>
        <div><span>Approved</span><strong>{formatInr(sum("Approved"))}</strong></div>
      </div>

      <h3 className="aff-head">Your links</h3>
      <label className="copy-link">
        Home page
        <span className="copy-row">
          <input readOnly value={homeLink} onFocus={(event) => event.target.select()} />
          <button className="btn btn--line" type="button" onClick={() => copy(homeLink)}>Copy</button>
        </span>
      </label>
      <label className="copy-link">
        Product link
        <select value={productId} onChange={(event) => setProductId(event.target.value)} aria-label="Product to share">
          {catalog.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <span className="copy-row">
          <input readOnly value={productLink} onFocus={(event) => event.target.select()} aria-label="Product link" />
          <button className="btn btn--line" type="button" onClick={() => copy(productLink)}>Copy</button>
        </span>
      </label>
      <p className="hint">You can also copy a link from the “Share and earn” box on any product page.</p>

      <h3 className="aff-head">Referred orders</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Date</th>
              <th>Items</th>
              <th>Amount</th>
              <th>Commission</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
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

      <h3 className="aff-head">Recent clicks</h3>
      {clicks.length === 0 ? (
        <p className="hint">No clicks yet. Open one of your links in a new tab of this browser to test it.</p>
      ) : (
        <ul className="aff-clicks">
          {clicks.slice(-6).reverse().map((click) => (
            <li key={click.at}>
              <span>{click.path}</span>
              <small>{new Date(click.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
