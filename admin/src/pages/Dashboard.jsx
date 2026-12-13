import { useAdmin } from "../context/Store";
import { inr } from "../utils";
import { PageHead, Pill } from "../components/ui";

export default function Dashboard() {
  const { state, can } = useAdmin();
  const { customers, vendors, products, orders, affiliates, onboarding } = state;
  const collected = orders.filter((order) => order.status === "delivered").reduce((sum, order) => sum + order.total, 0);
  const cards = [
    ["customers", "Customers", customers.length, `${customers.filter((item) => item.active).length} active`],
    ["vendors", "Vendors", vendors.length, `${vendors.filter((item) => item.account === "active").length} active`],
    ["kyc", "KYC queue", vendors.filter((item) => item.kyc === "submitted" || item.kyc === "correction").length, "Waiting for review"],
    ["products", "Products", products.length, `${products.filter((item) => item.status === "active").length} live`],
    ["orders", "Open orders", orders.filter((item) => !["delivered", "cancelled"].includes(item.status)).length, `${orders.filter((item) => item.status === "delivered").length} delivered`],
    ["revenue", "Collected", inr(collected), "Delivered orders"],
    ["affiliates", "Affiliates", affiliates.length, `${affiliates.filter((item) => item.status === "active").length} active`],
    ["onboarding", "Activated", onboarding.reduce((sum, item) => sum + item.activated, 0), "This month"],
  ].filter(([module]) => can(module));

  return (
    <>
      <PageHead title="Dashboard" text={`${state.session.title} · marketplace snapshot`} />
      {cards.length === 0 ? <section className="card">This role only has the dashboard.</section> : (
        <div className="stats">
          {cards.map(([key, label, value, hint]) => (
            <article key={key} className="card stat">
              <span>{label}</span>
              <strong>{value}</strong>
              <small>{hint}</small>
            </article>
          ))}
        </div>
      )}
      {can("orders") ? (
        <section className="card">
          <h2>Latest orders</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Vendor</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id}><td>{order.id}</td><td>{order.customer}</td><td>{order.vendor}</td><td>{inr(order.total)}</td><td><Pill status={order.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {can("kyc") ? (
        <section className="card">
          <h2>KYC waiting</h2>
          <ul className="lines">
            {vendors.filter((item) => item.kyc === "submitted" || item.kyc === "correction").map((item) => (
              <li key={item.id}><span>{item.business}</span><Pill status={item.kyc} /></li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
