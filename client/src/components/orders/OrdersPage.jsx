import { Link } from "react-router-dom";
import { statusLabel } from "../../data/account";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import Shot from "../ui/Shot";

export default function OrdersPage() {
  const { orders } = useStore();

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
        {orders.length === 0 ? (
          <p className="shop-empty">No orders yet. A placed order will show up here.</p>
        ) : (
          <div className="cart-list">
            {orders.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-card__top">
                  <div>
                    <strong>{order.id}</strong>
                    <p>Placed on {order.placedOn}</p>
                  </div>
                  <span className={`pill ${order.status === "delivered" ? "is-done" : ""}`}>{statusLabel(order.status)}</span>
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
