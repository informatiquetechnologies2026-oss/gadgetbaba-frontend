import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/vendor";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { day, inr } from "../utils";
import { PageHead, Pill, Status } from "../components/ui";

// GET /vendor/dashboard
export default function Dashboard() {
  const { user, vendor } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.dashboard(), "dashboard");
  const account = data?.account || vendor || {};

  return (
    <>
      <PageHead title="Dashboard" text={vendor?.storeName} />
      {user && !user.phoneVerified ? <VerifyPhone /> : null}
      {account.kycStatus && !(account.kycStatus === "approved" && account.isStoreActive) ? <KycBanner account={account} /> : null}
      <Status loading={loading && !data} error={error} onRetry={reload} />
      {data ? (
        <>
          <div className="stats">
            <StatLink label="Pending orders" value={data.orders.pending} hint="New, processing or ready to ship" to="/orders?group=pending" />
            <StatLink label="Dispatched" value={data.orders.dispatched} hint="With the courier" to="/orders?group=dispatched" />
            <StatLink label="Completed" value={data.orders.completed} hint="Delivered" to="/orders?group=completed" />
            <StatLink label="Cancelled or returned" value={data.orders.cancelled + data.orders.returned} hint={`${data.orders.total} orders in total`} to="/orders?group=closed" />
          </div>
          <div className="stats">
            <Stat label="Net earnings" value={inr(data.sales.netEarnings)} hint={`${inr(data.sales.grossSales)} sales − ${inr(data.sales.platformCommission)} commission`} />
            <Stat label="This month" value={inr(data.sales.thisMonthGross)} hint="Delivered sales" />
            <StatLink label="Products in review" value={data.products.pendingApproval} hint={data.products.rejected ? `${data.products.rejected} rejected, fix and resend` : "Waiting for GadgetBaba"} to="/products?view=pending" />
            <StatLink label="Low or out of stock" value={data.products.lowStock + data.products.outOfStock} hint={`${data.products.active} live of ${data.products.total}`} to="/products?view=low" />
          </div>
          {account.assignedExecutive ? (
            <p className="muted gap-bottom">Your GadgetBaba executive: <strong>{account.assignedExecutive.name}</strong> · {account.assignedExecutive.email}</p>
          ) : null}
          <section className="card table-card">
            <div className="section-head">
              <h2>Recent orders</h2>
              <Link to="/orders">View all</Link>
            </div>
            {data.recentOrders.length === 0 ? <p className="muted">No orders yet.</p> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Order</th><th>Date</th><th>Ship to</th><th>Total</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.recentOrders.map((order) => (
                      <tr key={order._id}>
                        <td><Link to={`/orders/${order._id}`}>{order.orderNumber}</Link></td>
                        <td>{day(order.createdAt)}</td>
                        <td>{order.shipTo?.fullName}<small>{order.shipTo?.city}</small></td>
                        <td>{inr(order.subTotal)}</td>
                        <td><Pill status={order.orderStatus} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}

function Stat({ label, value, hint }) {
  return (
    <article className="card stat">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </article>
  );
}

function StatLink({ label, value, hint, to }) {
  return (
    <Link className="card stat stat--link" to={to}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </Link>
  );
}

function KycBanner({ account }) {
  const title = {
    not_submitted: "Finish KYC to start selling",
    pending: "KYC is in review",
    rejected: "KYC was rejected",
    correction_required: "KYC needs a correction",
    approved: "Your store is paused",
  }[account.kycStatus];
  return (
    <section className="banner">
      <div>
        <strong>{title}</strong>
        <p>{account.kycRemarks || "Products and orders unlock after GadgetBaba approves your KYC and activates the store."}</p>
      </div>
      <Link className="btn" to="/kyc">Open KYC</Link>
    </section>
  );
}

// POST /auth/otp/send and /auth/otp/verify with purpose verify_phone.
export function VerifyPhone() {
  const { user, refresh, notify } = useAuth();
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go(work) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="banner banner--stack">
      <div>
        <strong>Verify your mobile number</strong>
        <p>We send order and KYC alerts to {user.phone}. Confirm it with a 6-digit code.</p>
      </div>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!sent) go(async () => { await api.sendOtp({ phone: user.phone, purpose: "verify_phone" }); setSent(true); });
          else go(async () => { await api.verifyOtp({ phone: user.phone, otp, purpose: "verify_phone" }); notify("Mobile number verified."); await refresh(); });
        }}
      >
        {sent ? <input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" aria-label="Code" /> : null}
        <button className="btn" type="submit" disabled={busy || (sent && otp.length !== 6)}>{sent ? "Verify" : "Send code"}</button>
      </form>
      {error ? <p className="error">{error}</p> : null}
    </section>
  );
}
