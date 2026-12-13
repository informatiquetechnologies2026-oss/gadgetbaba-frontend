import { useState } from "react";
import { useAdmin } from "../context/Store";
import { inr } from "../utils";
import { Guard, PageHead, Pill } from "../components/ui";

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function Affiliates() {
  const { state, setAffiliate } = useAdmin();
  const [drafts, setDrafts] = useState(() => Object.fromEntries(state.affiliates.map((item) => [item.id, String(item.rate)])));

  return (
    <Guard module="affiliates">
      <PageHead title="Affiliates" text={`Default marketplace commission is ${state.settings.commission}%. Each affiliate can have their own rate.`} />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Affiliate</th><th>Code</th><th>Clicks</th><th>Orders</th><th>Commission</th><th>Rate %</th><th>Status</th></tr></thead>
          <tbody>
            {state.affiliates.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.code}</td>
                <td>{item.clicks}</td>
                <td>{item.orders}</td>
                <td>{inr(item.commission)}</td>
                <td>
                  <form className="inline" onSubmit={(event) => { event.preventDefault(); setAffiliate(item.id, { rate: drafts[item.id], status: item.status }); }}>
                    <input value={drafts[item.id]} onChange={(event) => setDrafts({ ...drafts, [item.id]: event.target.value })} aria-label={`${item.name} rate`} />
                    <button className="text-btn" type="submit">Save</button>
                  </form>
                </td>
                <td>
                  <button className="text-btn" type="button" onClick={() => setAffiliate(item.id, { rate: item.rate, status: item.status === "active" ? "paused" : "active" })}>
                    <Pill status={item.status} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}

export function Revenue() {
  const { state } = useAdmin();
  const rows = state.orders.filter((order) => order.status !== "cancelled");
  const collected = state.orders.filter((order) => order.status === "delivered").reduce((sum, order) => sum + order.total, 0);
  const open = rows.filter((order) => order.status !== "delivered").reduce((sum, order) => sum + order.total, 0);

  function exportRows() {
    downloadCsv("gadgetbaba-revenue.csv", [
      ["Order", "Customer", "Vendor", "Payment", "Status", "Total"],
      ...state.orders.map((order) => [order.id, order.customer, order.vendor, order.payment, order.status, order.total]),
    ]);
  }

  return (
    <Guard module="revenue">
      <PageHead title="Revenue" text="Collected means delivered orders. Open is everything else that is not cancelled.">
        <button className="btn" type="button" onClick={exportRows}>Export CSV</button>
      </PageHead>
      <div className="stats">
        <article className="card stat"><span>Collected</span><strong>{inr(collected)}</strong></article>
        <article className="card stat"><span>Open</span><strong>{inr(open)}</strong></article>
        <article className="card stat"><span>Affiliate payable</span><strong>{inr(state.affiliates.reduce((sum, item) => sum + item.commission, 0))}</strong></article>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Vendor</th><th>Payment</th><th>Status</th><th>Total</th></tr></thead>
          <tbody>
            {rows.map((order) => (
              <tr key={order.id}><td>{order.id}</td><td>{order.vendor}</td><td>{order.payment}</td><td><Pill status={order.status} /></td><td>{inr(order.total)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}

export function Reports() {
  const { state } = useAdmin();
  const delivered = state.orders.filter((order) => order.status === "delivered").length;
  const cancelled = state.orders.filter((order) => order.status === "cancelled").length;
  const metrics = [
    ["Customers", state.customers.length],
    ["Active vendors", state.vendors.filter((item) => item.account === "active").length],
    ["Inactive vendors", state.vendors.filter((item) => item.account !== "active").length],
    ["KYC pending", state.vendors.filter((item) => item.kyc === "submitted").length],
    ["Live products", state.products.filter((item) => item.status === "active").length],
    ["Delivered orders", delivered],
    ["Cancelled orders", cancelled],
    ["Affiliate commission", inr(state.affiliates.reduce((sum, item) => sum + item.commission, 0))],
  ];

  return (
    <Guard module="reports">
      <PageHead title="Reports" text="Operational counts for this demo dataset. They update when you change orders, vendors or products." />
      <div className="stats">
        {metrics.map(([label, value]) => (
          <article key={label} className="card stat"><span>{label}</span><strong>{value}</strong></article>
        ))}
      </div>
      <section className="card">
        <h2>Onboarding this month</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Executive</th><th>Assigned</th><th>KYC submitted</th><th>Activated</th></tr></thead>
            <tbody>
              {state.onboarding.map((item) => (
                <tr key={item.id}><td>{item.name}</td><td>{item.assigned}</td><td>{item.submitted}</td><td>{item.activated}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Guard>
  );
}
