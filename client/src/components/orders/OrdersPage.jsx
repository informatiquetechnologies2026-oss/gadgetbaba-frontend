import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { formatInr } from "../../utils/currency";
import { day, statusLabel, statusTone } from "../../utils/shop";
import Shot from "../ui/Shot";

const TABS = [
  ["", "All orders"],
  ["active", "In progress"],
  ["delivered", "Delivered"],
  ["returned", "Returns"],
  ["cancelled", "Cancelled"],
];

const EMPTY = {
  "": "No orders yet. A placed order shows up here.",
  active: "Nothing on the way right now.",
  delivered: "No delivered orders yet.",
  returned: "No returns. You can return a delivered item from its order page within 7 days.",
  cancelled: "No cancelled orders.",
};

// GET /orders
export default function OrdersPage() {
  const { signedIn, openAuth } = useStore();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useApi(() => api.orders({ status, page, limit: 10 }), `${status}-${page}`, { enabled: signedIn });

  if (!signedIn) {
    return (
      <main className="shop-page">
        <div className="container narrow">
          <h1 className="page-title">My Orders</h1>
          <p className="shop-empty">Log in to see your orders, or <Link to="/track">track an order</Link> with its number and your mobile.</p>
          <button className="btn" type="button" onClick={() => openAuth("login", "/orders")}>Login / Sign Up</button>
        </div>
      </main>
    );
  }

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          Orders
        </p>
        <div className="cart-head">
          <h1>My Orders</h1>
          <Link className="text-link" to="/track">
            Track an order
          </Link>
        </div>
        <div className="order-tabs" role="tablist" aria-label="Order view">
          {TABS.map(([id, text]) => (
            <button key={id || "all"} type="button" role="tab" aria-selected={status === id} className={status === id ? "is-on" : ""} onClick={() => { setStatus(id); setPage(1); }}>
              {text}
            </button>
          ))}
        </div>
        {loading && !data ? <p className="hint">Loading orders…</p> : null}
        {error ? (
          <p className="shop-empty">
            {error} <button className="text-link" type="button" onClick={reload}>Try again</button>
          </p>
        ) : null}
        {data?.length === 0 ? <p className="shop-empty">{EMPTY[status]}</p> : null}
        {data?.length ? (
          <div className="cart-list">
            {data.map((order) => (
              <article className="order-card" key={order._id}>
                <div className="order-card__top">
                  <div>
                    <strong>{order.orderNumber}</strong>
                    <p>Placed on {day(order.createdAt)}</p>
                  </div>
                  <span className={`pill ${statusTone(order.status)}`}>{statusLabel(order.status)}</span>
                </div>
                <div className="order-card__items">
                  {(order.items || [order.firstItem]).filter(Boolean).slice(0, 4).map((item, index) => (
                    <div key={`${item.productId || index}`}>
                      <Shot src={item.image} alt="" />
                      <span>
                        {item.title}
                        {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                      </span>
                    </div>
                  ))}
                  {(order.items?.length || 0) > 4 ? <p className="hint">+ {order.items.length - 4} more</p> : null}
                </div>
                <div className="order-card__foot">
                  <strong>{formatInr(order.grandTotal)}</strong>
                  <Link className="btn btn--line" to={`/orders/${order._id}`}>
                    {order.status === "payment_pending" ? "Pay now" : "View details"}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : null}
        {meta && meta.totalPages > 1 ? (
          <div className="form-actions pager">
            <button className="btn btn--line" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Newer</button>
            <span>Page {meta.page} of {meta.totalPages}</span>
            <button className="btn btn--line" type="button" disabled={page >= meta.totalPages} onClick={() => setPage((value) => value + 1)}>Older</button>
          </div>
        ) : null}
      </div>
    </main>
  );
}
