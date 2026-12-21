import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { returnReasons, returnSteps, returnWindowEnds, statusLabel } from "../../data/account";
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
  const [returning, setReturning] = useState(false);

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

  const canCancel = !["delivered", "cancelled", "cancel_requested", "return_requested", "returned"].includes(order.status);
  const windowEnds = returnWindowEnds(order);
  const canReturn = order.status === "delivered" && windowEnds && windowEnds.getTime() > Date.now();
  const endsLabel = windowEnds ? windowEnds.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";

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
        {order.returnRequest ? <ReturnStatus order={order} /> : null}
        {returning ? <ReturnForm order={order} onClose={() => setReturning(false)} /> : null}
        <section className="panel">
          <OrderTimeline status={["return_requested", "returned"].includes(order.status) ? "delivered" : order.status} />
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
            {canReturn && !returning ? (
              <>
                <button className="btn btn--line btn--block" type="button" onClick={() => setReturning(true)}>
                  Return items
                </button>
                <p className="hint">Returns are open until {endsLabel}.</p>
              </>
            ) : null}
            {order.status === "delivered" && windowEnds && !canReturn ? (
              <p className="hint">The {7}-day return window closed on {endsLabel}.</p>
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

function ReturnForm({ order, onClose }) {
  const { requestReturn } = useStore();
  const [itemIds, setItemIds] = useState(order.items.length === 1 ? [order.items[0].id] : []);
  const [reason, setReason] = useState("");
  const [comments, setComments] = useState("");
  const [error, setError] = useState("");
  const refund = order.items.filter((item) => itemIds.includes(item.id)).reduce((sum, item) => sum + item.price * item.qty, 0);

  const toggle = (id) => setItemIds((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));

  const submit = (event) => {
    event.preventDefault();
    const problem = requestReturn(order.id, { itemIds, reason, comments });
    setError(problem);
    if (!problem) onClose();
  };

  return (
    <form className="panel return-form" onSubmit={submit}>
      <h2>Return items</h2>
      <fieldset>
        <legend>Which items?</legend>
        {order.items.map((item) => (
          <label key={item.id} className="return-item">
            <input type="checkbox" checked={itemIds.includes(item.id)} onChange={() => toggle(item.id)} />
            <Shot src={item.image} alt="" />
            <span>
              {item.name}
              {item.qty > 1 ? ` × ${item.qty}` : ""}
            </span>
            <strong>{formatInr(item.price * item.qty)}</strong>
          </label>
        ))}
      </fieldset>
      <label>
        Reason
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="">Choose a reason</option>
          {returnReasons.map(([id, text]) => (
            <option key={id} value={id}>{text}</option>
          ))}
        </select>
      </label>
      <label>
        Tell us more (optional)
        <textarea value={comments} onChange={(event) => setComments(event.target.value)} placeholder="What is wrong with the item?" />
      </label>
      {error ? <p className="auth__error">{error}</p> : null}
      <p className="hint">
        Refund of {formatInr(refund)} goes back to {order.payment} after the courier picks the item up and it passes a check.
      </p>
      <div className="form-actions">
        <button className="btn" type="submit">Request return</button>
        <button className="btn btn--line" type="button" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

function ReturnStatus({ order }) {
  const request = order.returnRequest;
  const current = returnSteps.findIndex((step) => step.id === request.status);
  const reason = returnReasons.find(([id]) => id === request.reason)?.[1] || request.reason;
  const items = order.items.filter((item) => request.itemIds.includes(item.id));

  return (
    <section className="panel return-status">
      <div className="order-card__top">
        <div>
          <strong>Return {request.id}</strong>
          <p>Requested on {request.requestedOn} · {reason}</p>
        </div>
        <span className={`pill ${request.status === "refunded" ? "is-done" : ""}`}>{returnSteps[current]?.label || request.status}</span>
      </div>
      <ol className="timeline">
        {returnSteps.map((step, index) => (
          <li key={step.id} className={index < current ? "is-done" : index === current ? "is-current" : ""}>
            <span />
            {step.label}
          </li>
        ))}
      </ol>
      <p className="status-note">
        {items.map((item) => item.name).join(", ")} · Refund {formatInr(request.refundAmount)}
        {request.status === "requested" ? ". GadgetBaba reviews returns within 2 working days." : ""}
        {request.refundNote ? `. ${request.refundNote}` : ""}
      </p>
    </section>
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
