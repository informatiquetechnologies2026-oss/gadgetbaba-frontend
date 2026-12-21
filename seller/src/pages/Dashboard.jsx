import { Link } from "react-router-dom";
import { useSeller } from "../context/Store";
import { inr, LOW_STOCK, orderTotal } from "../utils";
import { PageHead, Pill } from "../components/ui";

// Same buckets as GET /vendor/dashboard in the vendor API doc.
export const ORDER_GROUPS = {
  pending: ["placed", "processing", "ready"],
  dispatched: ["dispatched", "in_transit", "out_for_delivery"],
  completed: ["delivered"],
};

export default function Dashboard() {
  const { shop, active } = useSeller();
  const { products, orders, user } = shop;
  const count = (group) => orders.filter((order) => ORDER_GROUPS[group].includes(order.status)).length;
  const revenue = orders.filter((order) => order.status === "delivered").reduce((sum, order) => sum + orderTotal(order), 0);
  const inReview = products.filter((item) => item.approval === "pending").length;
  const rejected = products.filter((item) => item.approval === "rejected").length;
  const lowStock = products.filter((item) => item.approval === "approved" && item.qty <= LOW_STOCK);

  const orderStats = [
    ["Pending orders", count("pending"), "Placed, processing or ready to ship", "/orders?group=pending"],
    ["Dispatched", count("dispatched"), "With the courier", "/orders?group=dispatched"],
    ["Completed", count("completed"), "Delivered", "/orders?group=completed"],
    ["Delivered sales", inr(revenue), "Before GadgetBaba commission", "/orders?group=completed"],
  ];
  const productStats = [
    ["Live products", products.filter((item) => item.status === "active").length, `${products.length} in total`],
    ["In review", inReview, "Waiting for GadgetBaba approval"],
    ["Rejected", rejected, rejected ? "Fix and send again" : "Nothing to fix"],
    ["Low or out of stock", lowStock.length, `${LOW_STOCK} or fewer left`],
  ];

  return (
    <>
      <PageHead title="Dashboard" text={`${user.business} · ${user.city}`} />
      {!active ? (
        <section className="banner">
          <div>
            <strong>{user.kyc.status === "rejected" ? "KYC needs a correction" : user.kyc.status === "submitted" ? "KYC is in review" : "Finish KYC to start selling"}</strong>
            <p>{user.kyc.note || "Products and orders unlock after GadgetBaba activates the account."}</p>
          </div>
          <Link className="btn" to="/kyc">Review KYC</Link>
        </section>
      ) : null}
      <div className="stats">
        {orderStats.map(([label, value, hint, to]) => (
          <Link key={label} className="card stat stat--link" to={to}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </Link>
        ))}
      </div>
      <div className="stats">
        {productStats.map(([label, value, hint]) => (
          <article key={label} className="card stat">
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </article>
        ))}
      </div>
      {lowStock.length ? (
        <section className="banner">
          <div>
            <strong>Restock soon</strong>
            <p>{lowStock.map((item) => `${item.name} (${item.qty} left)`).join(", ")}</p>
          </div>
          <Link className="btn btn--ghost" to="/products">Open products</Link>
        </section>
      ) : null}
      <section className="card table-card">
        <div className="section-head">
          <h2>Recent orders</h2>
          <Link to="/orders">View all</Link>
        </div>
        {orders.length === 0 ? <p className="muted">No orders yet.</p> : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id}>
                    <td><Link to={`/orders/${order.id}`}>{order.id}</Link></td>
                    <td>{order.customer}</td>
                    <td>{inr(orderTotal(order))}</td>
                    <td><Pill status={order.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
