import { Link, useNavigate, useParams } from "react-router-dom";
import { statusLabel } from "../../data/account";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import Shot from "../ui/Shot";
import OrderTimeline from "./OrderTimeline";

function useOrder() {
  const { orderId = "" } = useParams();
  const { orders } = useStore();
  return orders.find((order) => order.id === orderId) || null;
}

export function OrderDetailPage() {
  const navigate = useNavigate();
  const order = useOrder();
  const { cancelOrder } = useStore();

  if (!order) {
    return (
      <main className="shop-page">
        <div className="container">
          <p className="shop-empty">This order is not in your account.</p>
          <Link className="text-link" to="/orders">
            Back to orders
          </Link>
        </div>
      </main>
    );
  }

  const canCancel = !["delivered", "cancelled", "cancel_requested"].includes(order.status);

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/orders">Orders</Link>
          <span>›</span>
          {order.id}
        </p>
        <div className="cart-head">
          <h1>{order.id}</h1>
          <span className="pill">{statusLabel(order.status)}</span>
        </div>
        <section className="panel">
          <OrderTimeline status={order.status} />
          {order.partner ? (
            <p className="status-note">
              {order.partner} · AWB {order.awb}
            </p>
          ) : null}
        </section>
        <div className="cart-layout">
          <section className="cart-list">
            {order.items.map((item) => (
              <article className="cart-item" key={item.id}>
                <div className="cart-item__photo">
                  <Shot src={item.image} alt="" />
                </div>
                <div className="cart-item__info">
                  <h2>{item.name}</h2>
                  <p>{item.detail}</p>
                  <p>Qty {item.qty}</p>
                </div>
                <div className="cart-item__price">
                  <strong>{formatInr(item.price * item.qty)}</strong>
                </div>
              </article>
            ))}
          </section>
          <aside className="summary">
            <h2>Delivery</h2>
            <p className="address-card__text">
              {order.address.name}
              <br />
              {order.address.line}, {order.address.city}, {order.address.state} {order.address.pin}
              <br />
              {order.address.phone}
            </p>
            <dl>
              <div>
                <dt>Payment</dt>
                <dd>{order.payment}</dd>
              </div>
              <div>
                <dt>Item total</dt>
                <dd>{formatInr(order.subtotal)}</dd>
              </div>
              {order.discount ? (
                <div>
                  <dt>Coupon {order.couponCode}</dt>
                  <dd className="is-green">-{formatInr(order.discount)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Delivery</dt>
                <dd className="is-green">FREE</dd>
              </div>
            </dl>
            <div className="summary__total">
              <strong>Total</strong>
              <strong>{formatInr(order.total)}</strong>
            </div>
            {canCancel ? (
              <button className="btn btn--line btn--block" type="button" onClick={() => cancelOrder(order.id)}>
                Request cancellation
              </button>
            ) : null}
            <button className="text-link" type="button" onClick={() => navigate("/track")}>
              Track another order
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}

export function OrderSuccessPage() {
  const order = useOrder();
  if (!order) {
    return (
      <main className="shop-page">
        <div className="container">
          <p className="shop-empty">We could not find that order.</p>
        </div>
      </main>
    );
  }
  return (
    <main className="shop-page">
      <div className="container success">
        <p className="success__mark">✓</p>
        <h1>Order placed</h1>
        <p>
          Payment received via {order.payment}. Order <strong>{order.id}</strong> is confirmed.
        </p>
        <div className="form-actions">
          <Link className="btn" to={`/orders/${order.id}`}>
            View order
          </Link>
          <Link className="btn btn--line" to="/">
            Continue shopping
          </Link>
        </div>
      </div>
    </main>
  );
}
