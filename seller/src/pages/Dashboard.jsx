import { Link } from "react-router-dom";
import { useSeller } from "../context/Store";
import { inr, orderTotal } from "../utils";
import { PageHead, Pill } from "../components/ui";

export default function Dashboard() {
  const { shop, active } = useSeller();
  const { products, orders, user } = shop;
  const open = orders.filter((order) => !["delivered"].includes(order.status));
  const revenue = orders.filter((order) => order.status === "delivered").reduce((sum, order) => sum + orderTotal(order), 0);
  const stats = [
    ["Products", products.length],
    ["Live products", products.filter((item) => item.status === "active").length],
    ["Open orders", open.length],
    ["Delivered sales", inr(revenue)],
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
        {stats.map(([label, value]) => (
          <article key={label} className="card stat">
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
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
                {orders.slice(0, 4).map((order) => (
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
