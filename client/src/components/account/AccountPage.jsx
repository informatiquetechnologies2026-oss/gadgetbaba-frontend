import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { affiliateLink } from "../../utils/affiliate";
import { formatInr } from "../../utils/currency";
import { PASSWORD_HINT, day, isEmail, localPhone, statusLabel, statusTone, strongPassword, toPhone } from "../../utils/shop";
import AddressForm, { addressText } from "./AddressForm";

export default function AccountPage() {
  const { section = "profile" } = useParams();
  const navigate = useNavigate();
  const { user, openAuth, logout } = useStore();

  if (!user) {
    return (
      <main className="shop-page">
        <div className="container narrow">
          <h1 className="page-title">Your account</h1>
          <p className="shop-empty">Log in to see your profile, addresses and affiliate dashboard.</p>
          <button className="btn" type="button" onClick={() => openAuth("login", "/account")}>
            Login / Sign Up
          </button>
        </div>
      </main>
    );
  }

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
              onClick={async () => {
                await logout();
                navigate("/");
              }}
            >
              Logout
            </button>
          </nav>

          <section className="account__panel">
            {section === "addresses" ? <Addresses /> : section === "affiliate" ? <Affiliate /> : <Profile />}
          </section>
        </div>
      </div>
    </main>
  );
}

// PUT /me/profile. A new email must be confirmed; a password can be set for OTP-only accounts.
function Profile() {
  const { user, setUser, run, openAuth } = useStore();
  const [form, setForm] = useState({ name: user.name || "", email: user.email || "", phone: localPhone(user.phone) });
  const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");

  useEffect(() => setForm({ name: user.name || "", email: user.email || "", phone: localPhone(user.phone) }), [user]);

  const save = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) return setError("Enter your name.");
    if (form.email.trim() && !isEmail(form.email)) return setError("Enter a valid email.");
    if (!/^[6-9]\d{9}$/.test(form.phone)) return setError("Mobile number should be 10 digits.");
    setError("");
    const body = { name: form.name.trim() };
    if (form.email.trim().toLowerCase() !== (user.email || "")) body.email = form.email.trim();
    if (toPhone(form.phone) !== user.phone) body.phone = toPhone(form.phone);
    const result = await run(api.updateProfile(body));
    if (result?.data) {
      setUser(result.data);
      if (body.email && result.data.email) openAuth("verify-email");
    }
    return undefined;
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (!strongPassword(password.next)) return setError(PASSWORD_HINT);
    if (password.next !== password.confirm) return setError("The two passwords do not match.");
    setError("");
    // With the current password: PATCH /auth/change-password checks it. Without it (an account
    // that only ever used OTP): PUT /me/profile sets the first password.
    const result = password.current
      ? await run(api.changePassword(password.current, password.next), "Password changed")
      : await run(api.updateProfile({ password: password.next }), "Password set. You can now log in with it.");
    if (result) {
      if (result.data?._id) setUser(result.data);
      setPassword({ current: "", next: "", confirm: "" });
    }
    return undefined;
  };

  return (
    <>
      <h2>Profile</h2>
      <form className="form-grid" onSubmit={save}>
        <label>
          Full name
          <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} autoComplete="email" />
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
          <input value={form.phone} inputMode="numeric" onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} autoComplete="tel-national" />
          {user.phoneVerified ? <small className="verify verify--ok">Verified</small> : <small className="verify">Not verified</small>}
        </label>
        {error ? <p className="auth__error">{error}</p> : null}
        <button className="btn" type="submit">
          Save profile
        </button>
      </form>

      <h2 className="gap-top">Password</h2>
      <p className="hint">Change your password, or set one if you have only logged in with a code so far.</p>
      <form className="form-grid" onSubmit={savePassword}>
        <label>
          Current password
          <input type="password" value={password.current} onChange={(event) => setPassword((current) => ({ ...current, current: event.target.value }))} autoComplete="current-password" placeholder="Leave empty if you never set one" />
        </label>
        <div className="form-grid__row">
          <label>
            New password
            <input type="password" value={password.next} onChange={(event) => setPassword((current) => ({ ...current, next: event.target.value }))} autoComplete="new-password" />
          </label>
          <label>
            Type it again
            <input type="password" value={password.confirm} onChange={(event) => setPassword((current) => ({ ...current, confirm: event.target.value }))} autoComplete="new-password" />
          </label>
        </div>
        <small className="hint">{PASSWORD_HINT}</small>
        <button className="btn btn--line" type="submit">
          Save password
        </button>
      </form>
    </>
  );
}

// GET/POST/PUT/DELETE /me/addresses and PATCH /me/addresses/:id/default.
function Addresses() {
  const { user, run } = useStore();
  const { data, loading, error, reload } = useApi(() => api.addresses(), "addresses");
  const [editing, setEditing] = useState(null);
  const list = data || [];

  const save = async (body) => {
    const result = await run(editing && editing !== "new" ? api.updateAddress(editing, body) : api.addAddress(body));
    if (!result) return false;
    setEditing(null);
    reload();
    return true;
  };
  const act = async (promise) => {
    if (await run(promise)) reload();
  };

  return (
    <>
      <h2>Saved addresses</h2>
      {loading && !data ? <p className="hint">Loading…</p> : null}
      {error ? <p className="auth__error">{error}</p> : null}
      {data && !list.length ? <p className="hint">No saved address yet.</p> : null}
      <div className="cart-list">
        {list.map((item) =>
          editing === item._id ? (
            <article className="address-card" key={item._id}>
              <AddressForm initial={item} onSave={save} onCancel={() => setEditing(null)} />
            </article>
          ) : (
            <article className="address-card" key={item._id}>
              <span className="pill">{item.label}</span>
              {item.isDefault ? <span className="pill is-done">Default</span> : null}
              <strong>{item.fullName}</strong>
              <p>
                {addressText(item)}
                <br />
                {item.phone}
              </p>
              <div className="address-card__actions">
                <button type="button" onClick={() => setEditing(item._id)}>Edit</button>
                {!item.isDefault ? <button type="button" onClick={() => act(api.setDefaultAddress(item._id))}>Make default</button> : null}
                <button type="button" onClick={() => act(api.removeAddress(item._id))}>Remove</button>
              </div>
            </article>
          )
        )}
      </div>
      {editing === "new" ? (
        <AddressForm onSave={save} onCancel={() => setEditing(null)} defaultName={user.name} defaultPhone={user.phone} />
      ) : list.length < 10 ? (
        <button className="btn" type="button" onClick={() => setEditing("new")}>
          Add address
        </button>
      ) : (
        <p className="hint">You can save up to 10 addresses.</p>
      )}
    </>
  );
}

// POST /affiliate/join, GET /affiliate/me, /affiliate/referrals, /affiliate/earnings, PUT /affiliate/payout-details.
function Affiliate() {
  const { user, run, refreshUser } = useStore();
  const joined = Boolean(user.affiliate);
  const me = useApi(() => api.affiliate(), `affiliate-${joined}`, { enabled: joined });

  const join = async () => {
    if (await run(api.joinAffiliate())) {
      await refreshUser();
    }
  };

  if (!joined) {
    return (
      <>
        <h2>Affiliate</h2>
        <p>Share links to any product. When someone buys through your link within 30 days, you earn commission once the order is delivered and the return window closes.</p>
        <button className="btn" type="button" onClick={join}>
          Join affiliate program
        </button>
      </>
    );
  }
  if (!me.data) return me.error ? <p className="auth__error">{me.error}</p> : <p className="hint">Loading your dashboard…</p>;
  return <AffiliateDashboard profile={me.data} onChange={me.reload} />;
}

function AffiliateDashboard({ profile, onChange }) {
  const { notify } = useStore();
  const [status, setStatus] = useState("");
  const referrals = useApi(() => api.referrals({ status, limit: 20 }), `ref-${status}`);
  const earnings = useApi(() => api.earnings(), "earnings");
  const [productQuery, setProductQuery] = useState("");
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const { totals } = profile;
  const homeLink = affiliateLink("/", profile.referralCode);
  const productLink = productId ? affiliateLink(`/product/${productId}`, profile.referralCode) : "";

  useEffect(() => {
    const handle = window.setTimeout(() => {
      api.products({ search: productQuery.trim(), limit: 20, sort: productQuery.trim() ? "relevance" : "rating" })
        .then(({ data }) => {
          setProducts(data);
          setProductId((current) => (data.some((item) => item._id === current) ? current : data[0]?._id || ""));
        })
        .catch(() => setProducts([]));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [productQuery]);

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
      <h2>Affiliate</h2>
      <p className="hint">
        Joined {day(profile.joinedAt)}. Code <strong>{profile.referralCode}</strong>. You earn {profile.commissionPercent}% of the order value. A link credits you for {profile.attributionWindowDays || 30} days.
      </p>
      <div className="aff-stats">
        <div><span>Link clicks</span><strong>{totals.clicks}</strong></div>
        <div><span>Orders</span><strong>{totals.conversions}</strong></div>
        <div><span>Pending</span><strong>{formatInr(totals.pendingEarnings)}</strong></div>
        <div><span>Approved</span><strong>{formatInr(totals.approvedEarnings)}</strong></div>
        <div><span>Paid out</span><strong>{formatInr(totals.paidEarnings)}</strong></div>
      </div>

      <h3 className="aff-head">Your links</h3>
      <label className="copy-link">
        Home page
        <span className="copy-row">
          <input readOnly value={homeLink} onFocus={(event) => event.target.select()} />
          <button className="btn btn--line" type="button" onClick={() => copy(homeLink)}>Copy</button>
        </span>
      </label>
      <div className="copy-link">
        Product link
        <span className="copy-row">
          <input value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Search a product" aria-label="Search a product to share" />
          <select value={productId} onChange={(event) => setProductId(event.target.value)} aria-label="Product to share">
            {products.map((item) => (
              <option key={item._id} value={item._id}>{item.title}</option>
            ))}
          </select>
        </span>
        {productLink ? (
          <span className="copy-row">
            <input readOnly value={productLink} onFocus={(event) => event.target.select()} aria-label="Product link" />
            <button className="btn btn--line" type="button" onClick={() => copy(productLink)}>Copy</button>
          </span>
        ) : null}
      </div>
      <p className="hint">You can also copy a link from the “Share and earn” box on any product page.</p>

      <h3 className="aff-head">Referred orders</h3>
      <div className="order-tabs" role="tablist" aria-label="Commission status">
        {[["", "All"], ["pending", "Pending"], ["approved", "Approved"], ["paid", "Paid"], ["cancelled", "Cancelled"]].map(([id, text]) => (
          <button key={id || "all"} type="button" role="tab" aria-selected={status === id} className={status === id ? "is-on" : ""} onClick={() => setStatus(id)}>
            {text}
          </button>
        ))}
      </div>
      {referrals.data?.length === 0 ? <p className="hint">No referred orders here yet.</p> : null}
      {referrals.data?.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Order</th><th>Date</th><th>Items</th><th>Amount</th><th>Commission</th><th>Status</th></tr>
            </thead>
            <tbody>
              {referrals.data.map((row) => (
                <tr key={row._id}>
                  <td>{row.orderNumber}</td>
                  <td>{day(row.createdAt)}</td>
                  <td>{row.items.length > 1 ? `${row.items[0]} + ${row.items.length - 1} more` : row.items[0]}</td>
                  <td>{formatInr(row.orderAmount)}</td>
                  <td>{formatInr(row.amount)}</td>
                  <td><span className={`pill ${statusTone(row.status)}`}>{statusLabel(row.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="hint">Pending turns into approved once the item is delivered and the return window closes. GadgetBaba pays approved earnings to your payout account.</p>

      <h3 className="aff-head">Payouts</h3>
      {earnings.data?.length ? (
        <ul className="aff-clicks">
          {earnings.data.map((row) => (
            <li key={row._id}>
              <span>
                {formatInr(row.amount)} · {row.commissionCount} order{row.commissionCount === 1 ? "" : "s"} · Ref {row.payoutReference}
              </span>
              <small>{day(row.paidAt)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No payouts yet.</p>
      )}

      <PayoutDetails current={profile.payoutDetails} onSaved={onChange} />
    </>
  );
}

function PayoutDetails({ current, onSaved }) {
  const { run } = useStore();
  const [open, setOpen] = useState(current?.status !== "added");
  const [method, setMethod] = useState(current?.upiId && !current?.accountNumberLast4 ? "upi" : "bank");
  const [form, setForm] = useState({ accountHolderName: current?.accountHolderName || "", accountNumber: "", ifsc: current?.ifsc || "", upiId: "", pan: "" });
  const update = (key) => (event) => setForm((value) => ({ ...value, [key]: ["ifsc", "pan"].includes(key) ? event.target.value.toUpperCase() : event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const body = { accountHolderName: form.accountHolderName.trim(), ...(form.pan.trim() ? { pan: form.pan.trim() } : {}) };
    if (method === "bank") Object.assign(body, { accountNumber: form.accountNumber.replace(/\s/g, ""), ifsc: form.ifsc.trim() });
    else body.upiId = form.upiId.trim();
    if (await run(api.savePayoutDetails(body))) {
      setOpen(false);
      onSaved();
    }
  };

  return (
    <>
      <h3 className="aff-head">Payout account</h3>
      {current?.status === "added" && !open ? (
        <p>
          {current.accountHolderName} · {current.accountNumberLast4 ? `Bank account ending ${current.accountNumberLast4} (${current.ifsc})` : `UPI ${current.upiId}`}
          {current.panLast4 ? ` · PAN ending ${current.panLast4}` : ""}{" "}
          <button className="text-link" type="button" onClick={() => setOpen(true)}>Change</button>
        </p>
      ) : (
        <form className="form-grid" onSubmit={submit}>
          {current?.status !== "added" ? <p className="hint">Add where we should send your earnings. Payouts start after this is saved.</p> : null}
          <label>
            Account holder name
            <input value={form.accountHolderName} onChange={update("accountHolderName")} required minLength={2} />
          </label>
          <div className="order-tabs" role="tablist" aria-label="Payout method">
            <button type="button" role="tab" aria-selected={method === "bank"} className={method === "bank" ? "is-on" : ""} onClick={() => setMethod("bank")}>Bank account</button>
            <button type="button" role="tab" aria-selected={method === "upi"} className={method === "upi" ? "is-on" : ""} onClick={() => setMethod("upi")}>UPI</button>
          </div>
          {method === "bank" ? (
            <div className="form-grid__row">
              <label>
                Account number
                <input value={form.accountNumber} onChange={update("accountNumber")} inputMode="numeric" required />
              </label>
              <label>
                IFSC
                <input value={form.ifsc} onChange={update("ifsc")} maxLength={11} required />
              </label>
            </div>
          ) : (
            <label>
              UPI ID
              <input value={form.upiId} onChange={update("upiId")} placeholder="name@bank" required />
            </label>
          )}
          <label>
            PAN (optional, for TDS)
            <input value={form.pan} onChange={update("pan")} maxLength={10} />
          </label>
          <div className="form-actions">
            <button className="btn" type="submit">Save payout account</button>
            {current?.status === "added" ? <button className="btn btn--line" type="button" onClick={() => setOpen(false)}>Cancel</button> : null}
          </div>
        </form>
      )}
    </>
  );
}
