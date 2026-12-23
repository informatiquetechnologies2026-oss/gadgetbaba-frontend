import { Link } from "react-router-dom";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { NAV } from "../nav";
import { day, inr, label, refName } from "../utils";
import { PageHead, Pill, Status } from "../components/ui";

export default function Dashboard() {
  const auth = useAuth();
  if (!auth.can("reports")) {
    const links = NAV.filter((item) => item.to !== "/" && item.allow(auth));
    return (
      <>
        <PageHead title={`Hello, ${auth.user.name}`} text="Your role has no dashboard access (reports.read). Pick a section to work on." />
        <div className="stats">
          {links.map((item) => (
            <Link key={item.to} className="card stat" to={item.to}><span>Open</span><strong>{item.label}</strong></Link>
          ))}
        </div>
      </>
    );
  }
  return <Summary />;
}

function Summary() {
  const { can } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.dashboard(), "dashboard");
  const affiliates = data?.affiliateSummary;
  const users = data?.usersByRole || [];
  const vendors = data?.vendorsByKyc || [];
  const revenue = data?.revenueMetrics || [];
  const paid = revenue.find((item) => item._id === "paid");

  return (
    <>
      <PageHead title="Dashboard" text="Marketplace snapshot from GET /admin/dashboard." />
      <Status loading={loading && !data} error={error} onRetry={reload} />
      {data ? (
        <>
          <div className="stats">
            <article className="card stat"><span>Customers</span><strong>{users.find((item) => item._id === "customer")?.count ?? 0}</strong><small>{users.find((item) => item._id === "customer")?.activeCount ?? 0} active</small></article>
            <article className="card stat"><span>Vendors</span><strong>{vendors.reduce((sum, item) => sum + item.count, 0)}</strong><small>{vendors.reduce((sum, item) => sum + item.activeStores, 0)} active stores</small></article>
            <article className="card stat"><span>Paid orders</span><strong>{paid?.orderCount ?? 0}</strong><small>Payment status paid</small></article>
            <article className="card stat"><span>Paid GMV</span><strong>{inr(paid?.grossMerchandiseVolume)}</strong><small>Gross merchandise volume</small></article>
          </div>
          <div className="grid-3">
            <BreakdownCard title="Users by role" rows={users} columns={[["Role", (row) => label(row._id)], ["Total", (row) => row.count], ["Active", (row) => row.activeCount]]} />
            <BreakdownCard title="Vendors by KYC" rows={vendors} columns={[["KYC", (row) => <Pill status={row._id} />], ["Vendors", (row) => row.count], ["Active stores", (row) => row.activeStores]]} />
            <BreakdownCard title="Orders by payment" rows={revenue} columns={[["Payment", (row) => <Pill status={row._id} />], ["Orders", (row) => row.orderCount], ["GMV", (row) => inr(row.grossMerchandiseVolume)]]} />
            <BreakdownCard title="Sub-orders by delivery status" rows={data.ordersByStatus || []} columns={[["Status", (row) => <Pill status={row._id} />], ["Sub-orders", (row) => row.count]]} />
            <BreakdownCard title="Products by status" rows={data.productsByStatus || []} columns={[["Status", (row) => <Pill status={row._id} />], ["Products", (row) => row.count]]} />
            <section className="card">
              <h2>Affiliates</h2>
              {affiliates ? (
                <dl className="facts">
                  <div><dt>Affiliates</dt><dd>{affiliates.affiliates}</dd></div>
                  <div><dt>Active</dt><dd>{affiliates.activeAffiliates}</dd></div>
                  <div><dt>Commission owed</dt><dd>{inr(affiliates.pendingCommission)}</dd></div>
                  <div><dt>Commission paid</dt><dd>{inr(affiliates.paidCommission)}</dd></div>
                </dl>
              ) : <p className="muted">No data.</p>}
            </section>
          </div>
          <OnboardingCard />
          <section className="card">
            <h2>Recent orders</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Gateway</th><th>Payment</th><th>Total</th></tr></thead>
                <tbody>
                  {(data.recentOrders || []).length === 0 ? <tr><td colSpan="6">No orders yet.</td></tr> : data.recentOrders.map((order) => (
                    <tr key={order._id}>
                      <td>{can("orders") ? <Link to={`/orders/${order._id}`}><strong>{order.orderNumber}</strong></Link> : <strong>{order.orderNumber}</strong>}</td>
                      <td>{day(order.createdAt)}</td>
                      <td>{refName(order.customerId)}</td>
                      <td>{label(order.paymentGateway)}</td>
                      <td><Pill status={order.paymentStatus} /></td>
                      <td>{inr(order.grandTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}

// Vendor onboarding performance (PDF section 15), from GET /admin/reports/onboarding.
function OnboardingCard() {
  const { user } = useAuth();
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const { data, loading, error, reload } = useApi(() => api.onboardingReport(year), `onboarding-${year}`);
  const rows = new Map();
  for (const entry of data?.report || []) {
    const key = entry._id?.executiveId;
    const row = rows.get(key) || { key, name: entry.executiveName || "—", email: entry.executiveEmail, thisMonth: 0, total: 0, approved: 0 };
    row.total += entry.totalVendors;
    row.approved += entry.approvedKyc;
    if (entry._id?.month === month) row.thisMonth += entry.totalVendors;
    rows.set(key, row);
  }
  const list = [...rows.values()].sort((a, b) => b.total - a.total);
  const monthName = today.toLocaleDateString("en-IN", { month: "long" });

  return (
    <section className="card">
      <div className="section-head">
        <h2>Vendor onboarding, {year}</h2>
        <Link to="/reports">Full report</Link>
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data && list.length === 0 ? "No vendors onboarded this year." : ""} />
      {list.length ? (
        <div className="table-wrap">
          <table className="compact">
            <thead><tr><th>Executive</th><th>{monthName}</th><th>This year</th><th>KYC approved</th><th>Approval rate</th></tr></thead>
            <tbody>
              {list.map((row) => (
                <tr key={row.key}>
                  <td><strong>{row.name}{row.key === user._id || row.key === user.id ? " (you)" : ""}</strong>{row.email ? <small>{row.email}</small> : null}</td>
                  <td>{row.thisMonth}</td>
                  <td>{row.total}</td>
                  <td>{row.approved}</td>
                  <td>{row.total ? `${Math.round((row.approved / row.total) * 100)}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function BreakdownCard({ title, rows, columns }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <table className="compact">
        <thead><tr>{columns.map(([heading]) => <th key={heading}>{heading}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 ? <tr><td colSpan={columns.length}>No data.</td></tr> : rows.map((row) => (
            <tr key={String(row._id)}>{columns.map(([heading, cell]) => <td key={heading}>{cell(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
