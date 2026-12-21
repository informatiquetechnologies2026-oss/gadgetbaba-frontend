import { useState } from "react";
import { Link } from "react-router-dom";
import { statusLabel } from "../../data/account";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import Shot from "../ui/Shot";

export default function OrdersPage() {
  const { orders } = useStore();
  const [view, setView] = useState("all");
  const isReturn = (order) => ["return_requested", "returned"].includes(order.status);
  const visible = orders.filter((order) => (view === "returns" ? isReturn(order) : view === "cancelled" ? ["cancelled", "cancel_requested"].includes(order.status) : true));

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
          {[["all", "All orders"], ["returns", "Returns"], ["cancelled", "Cancelled"]].map(([id, text]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? "is-on" : ""} onClick={() => setView(id)}>
              {text}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="shop-empty">{view === "all" ? "No orders yet. A placed order will show up here." : view === "returns" ? "No returns. You can return a delivered item from its order page within 7 days." : "No cancelled orders."}</p>
        ) : (
          <div className="cart-list">
            {visible.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-card__top">
                  <div>
                    <strong>{order.id}</strong>
                    <p>Placed on {order.placedOn}</p>
                  </div>
                  <span className={`pill ${["delivered", "returned"].includes(order.status) ? "is-done" : ""}`}>
                    {order.returnRequest && order.status === "return_requested" ? "Return requested" : statusLabel(order.status)}
                  </span>
                </div>
                <div className="order-card__items">
                  {order.items.map((item) => (
                    <div key={item.id}>
                      <Shot src={item.image} alt="" />
                      <span>
                        {item.name}
                        {item.qty > 1 ? ` × ${item.qty}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="order-card__foot">
                  <strong>{formatInr(order.total)}</strong>
                  <Link className="btn btn--line" to={`/orders/${order.id}`}>
                    View details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
