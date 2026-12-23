import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { formatInr } from "../../utils/currency";
import { RETURN_REASONS, RETURN_STEPS, day, reasonLabel, statusLabel, statusTone } from "../../utils/shop";
import { addressText } from "../account/AddressForm";
import { usePayment } from "../checkout/Payment";
import Shot from "../ui/Shot";
import OrderTimeline from "./OrderTimeline";

function NotSignedIn({ next }) {
  const { openAuth } = useStore();
  return (
    <main className="shop-page">
      <div className="container narrow">
        <p className="shop-empty">Log in to see this order.</p>
        <button className="btn" type="button" onClick={() => openAuth("login", next)}>Login</button>
      </div>
    </main>
  );
}

// GET /orders/:orderId. One order can hold several sellers' shipments (sub-orders),
// each cancelled, tracked and returned on its own.
export function OrderDetailPage() {
  const { orderId = "" } = useParams();
  const [params] = useSearchParams();
  const { signedIn, config } = useStore();
  const { data: order, loading, error, reload } = useApi(() => api.order(orderId), orderId, { enabled: signedIn });
  const [current, setCurrent] = useState(null);
  const shown = current || order;

  useEffect(() => setCurrent(null), [order]);

  // The live backend sends PhonePe customers back to /orders/:id?gateway=phonepe.
  if (params.get("gateway") === "phonepe") return <Navigate to={`/payment/return?orderId=${orderId}`} replace />;

  if (!signedIn) return <NotSignedIn next={`/orders/${orderId}`} />;
  if (!shown) {
    return (
      <main className="shop-page">
        <div className="container">
          {loading ? <p className="hint">Loading order…</p> : <p className="shop-empty">{error || "This order is not in your account."}</p>}
          <Link className="text-link" to="/orders">Back to orders</Link>
        </div>
      </main>
    );
  }

  const update = (next) => (next ? setCurrent(next) : reload());
  const cancellable = shown.subOrders.filter((sub) => sub.canCancel);

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/orders">Orders</Link>
          <span>›</span>
          {shown.orderNumber}
        </p>
        <div className="cart-head">
          <div>
            <h1>{shown.orderNumber}</h1>
            <p className="hint">Placed on {day(shown.createdAt)}</p>
          </div>
          <span className={`pill ${statusTone(shown.status)}`}>{statusLabel(shown.status)}</span>
        </div>

        {shown.status === "payment_pending" ? <RetryPayment order={shown} onChange={reload} /> : null}
        {shown.status === "payment_expired" ? <p className="panel status-note">Payment was not completed within 15 minutes, so the items were released. Add them to your cart again to order.</p> : null}

        {shown.returns?.map((row) => <ReturnStatus key={row._id} row={row} />)}

        <div className="cart-layout">
          <div className="cart-list">
            {shown.pendingItems?.length ? <PendingItems items={shown.pendingItems} /> : null}
            {shown.subOrders.map((sub, index) => (
              <Shipment key={sub._id} order={shown} sub={sub} index={index} count={shown.subOrders.length} windowDays={config.returnWindowDays} onChange={update} />
            ))}
          </div>
          <aside className="summary">
            <h2>Delivery</h2>
            <p className="address-card__text">
              {shown.shippingAddress.fullName}
              <br />
              {addressText(shown.shippingAddress)}
              <br />
              {shown.shippingAddress.phone}
            </p>
            <dl>
              <div>
                <dt>Payment</dt>
                <dd>
                  {shown.payment?.gateway === "phonepe" ? "PhonePe" : "Razorpay"} · {statusLabel(shown.paymentStatus)}
                </dd>
              </div>
              <div>
                <dt>Item total</dt>
                <dd>{formatInr(shown.itemsTotal)}</dd>
              </div>
              {shown.couponDiscount ? (
                <div>
                  <dt>Coupon {shown.couponCode}</dt>
                  <dd className="is-green">-{formatInr(shown.couponDiscount)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Delivery</dt>
                <dd className={shown.shipping ? "" : "is-green"}>{shown.shipping ? formatInr(shown.shipping) : "FREE"}</dd>
              </div>
            </dl>
            <div className="summary__total">
              <strong>Total</strong>
              <strong>{formatInr(shown.grandTotal)}</strong>
            </div>
            {cancellable.length > 1 ? <CancelForm order={shown} subOrderIds={[]} label="Cancel everything not yet shipped" onChange={update} /> : null}
            <Link className="text-link" to="/track">
              Track another order
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Shipment({ order, sub, index, count, windowDays, onChange }) {
  const [returning, setReturning] = useState(false);
  const ends = sub.returnWindowEndsAt ? day(sub.returnWindowEndsAt) : "";
  return (
    <section className="panel shipment">
      <div className="order-card__top">
        <div>
          <strong>{count > 1 ? `Shipment ${index + 1} of ${count}` : "Shipment"}</strong>
          <p>Sold by {sub.seller?.storeName || "GadgetBaba seller"}</p>
        </div>
        <span className={`pill ${statusTone(sub.orderStatus)}`}>{statusLabel(sub.orderStatus)}</span>
      </div>
      <OrderTimeline status={sub.orderStatus} history={sub.statusHistory} />
      {sub.trackingNumber ? (
        <p className="status-note">
          {sub.deliveryPartner} · AWB {sub.trackingNumber}
          {sub.trackingUrl ? (
            <>
              {" · "}
              <a href={sub.trackingUrl} target="_blank" rel="noreferrer">Track with courier</a>
            </>
          ) : null}
        </p>
      ) : null}
      {sub.cancellationReason ? <p className="status-note">Cancelled: {sub.cancellationReason}</p> : null}
      {sub.items.map((item) => (
        <div className="mini-line" key={item.productId}>
          <Shot src={item.image} alt="" />
          <span>
            <Link to={`/product/${item.productId}`}>{item.title}</Link>
            <small>
              Qty {item.quantity} · {formatInr(item.unitPrice)} each
            </small>
          </span>
          <strong>{formatInr(item.totalPrice)}</strong>
        </div>
      ))}
      <div className="shipment__actions">
        {sub.canCancel ? <CancelForm order={order} subOrderIds={[sub._id]} label="Cancel this shipment" onChange={onChange} /> : null}
        {sub.canReturn && !returning ? (
          <>
            <button className="btn btn--line" type="button" onClick={() => setReturning(true)}>
              Return items
            </button>
            <p className="hint">Returns are open until {ends}.</p>
          </>
        ) : null}
        {sub.orderStatus === "delivered" && !sub.canReturn && ends && new Date(sub.returnWindowEndsAt) < new Date() ? <p className="hint">The {windowDays}-day return window closed on {ends}.</p> : null}
      </div>
      {returning ? <ReturnForm order={order} sub={sub} onClose={() => setReturning(false)} onDone={() => { setReturning(false); onChange(); }} /> : null}
    </section>
  );
}

// POST /orders/:orderId/cancel. Allowed until a courier is assigned.
function CancelForm({ order, subOrderIds, label, onChange }) {
  const { run } = useStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <button className="btn btn--line" type="button" onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const result = await run(api.cancelOrder(order._id, { reason: reason.trim(), ...(subOrderIds.length ? { subOrderIds } : {}) }));
    setBusy(false);
    if (result) onChange(result.data);
  };
  return (
    <form className="cancel-form" onSubmit={submit}>
      <label>
        Why are you cancelling?
        <select value={reason} onChange={(event) => setReason(event.target.value)} required>
          <option value="">Choose a reason</option>
          <option>Ordered by mistake</option>
          <option>Found a better price</option>
          <option>Delivery is too slow</option>
          <option>Changed my mind</option>
        </select>
      </label>
      <p className="hint">The money goes back to your original payment method in 5-7 working days.</p>
      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy || !reason}>Confirm cancellation</button>
        <button className="btn btn--line" type="button" onClick={() => setOpen(false)}>Keep it</button>
      </div>
    </form>
  );
}

// POST /orders/:orderId/returns for one delivered shipment.
function ReturnForm({ order, sub, onClose, onDone }) {
  const { run } = useStore();
  const [chosen, setChosen] = useState(() => Object.fromEntries(sub.items.map((item) => [item.productId, sub.items.length === 1 ? item.quantity : 0])));
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const items = sub.items.filter((item) => chosen[item.productId] > 0).map((item) => ({ productId: item.productId, quantity: chosen[item.productId] }));
  const refund = sub.items.reduce((sum, item) => sum + item.unitPrice * (chosen[item.productId] || 0), 0);

  const submit = async (event) => {
    event.preventDefault();
    if (!items.length) return setError("Choose at least one item to return.");
    if (!reason) return setError("Choose a reason.");
    setError("");
    setBusy(true);
    const result = await run(api.requestReturn(order._id, { subOrderId: sub._id, items, reason, comment: comment.trim() }));
    setBusy(false);
    if (result) onDone();
    return undefined;
  };

  return (
    <form className="return-form" onSubmit={submit}>
      <h3>Return items</h3>
      <fieldset>
        <legend>Which items?</legend>
        {sub.items.map((item) => (
          <label key={item.productId} className="return-item">
            <input
              type="checkbox"
              checked={chosen[item.productId] > 0}
              onChange={(event) => setChosen((current) => ({ ...current, [item.productId]: event.target.checked ? item.quantity : 0 }))}
            />
            <Shot src={item.image} alt="" />
            <span>{item.title}</span>
            {item.quantity > 1 && chosen[item.productId] > 0 ? (
              <select value={chosen[item.productId]} onChange={(event) => setChosen((current) => ({ ...current, [item.productId]: Number(event.target.value) }))} aria-label={`How many ${item.title}`}>
                {Array.from({ length: item.quantity }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            ) : null}
            <strong>{formatInr(item.unitPrice * (chosen[item.productId] || item.quantity))}</strong>
          </label>
        ))}
      </fieldset>
      <label>
        Reason
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="">Choose a reason</option>
          {RETURN_REASONS.map(([id, text]) => (
            <option key={id} value={id}>{text}</option>
          ))}
        </select>
      </label>
      <label>
        Tell us more (optional)
        <textarea value={comment} onChange={(event) => setComment(event.target.value.slice(0, 500))} placeholder="What is wrong with the item?" />
      </label>
      {error ? <p className="auth__error">{error}</p> : null}
      <p className="hint">Refund of {formatInr(refund)} goes back to your original payment method after the courier picks the item up and it passes a check.</p>
      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>Request return</button>
        <button className="btn btn--line" type="button" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

// Before payment the live API has no sub-orders yet, only the reserved items.
function PendingItems({ items }) {
  return (
    <section className="panel shipment">
      <div className="order-card__top">
        <div>
          <strong>Items</strong>
          <p>Sent to the sellers once the payment is confirmed.</p>
        </div>
      </div>
      {items.map((item) => (
        <div className="mini-line" key={item.productId}>
          <Shot src={item.image} alt="" />
          <span>
            <Link to={`/product/${item.productId}`}>{item.title}</Link>
            <small>
              Qty {item.quantity} · {formatInr(item.unitPrice)} each
            </small>
          </span>
          <strong>{formatInr(item.totalPrice)}</strong>
        </div>
      ))}
    </section>
  );
}

function ReturnStatus({ row }) {
  const rejected = row.status === "rejected";
  const current = RETURN_STEPS.findIndex(([id]) => id === row.status);
  return (
    <section className="panel return-status">
      <div className="order-card__top">
        <div>
          <strong>Return {row.returnNumber}</strong>
          <p>
            Requested on {day(row.createdAt)} · {reasonLabel(row.reason)}
          </p>
        </div>
        <span className={`pill ${statusTone(row.status)}`}>{statusLabel(row.status)}</span>
      </div>
      {rejected ? null : (
        <ol className="timeline">
          {RETURN_STEPS.map(([id, text], index) => (
            <li key={id} className={index < current ? "is-done" : index === current ? "is-current" : ""}>
              <span />
              {text}
            </li>
          ))}
        </ol>
      )}
      <p className="status-note">
        {row.items.map((item) => `${item.title}${item.quantity > 1 ? ` × ${item.quantity}` : ""}`).join(", ")} · Refund {formatInr(row.refundAmount)}
        {row.status === "requested" ? ". GadgetBaba replies within 2 working days." : ""}
        {row.remarks ? `. ${row.remarks}` : ""}
      </p>
    </section>
  );
}

// POST /orders/:orderId/payment/retry while the 15-minute stock hold lasts.
function RetryPayment({ order, onChange }) {
  const { config, notify } = useStore();
  const { pay, dialog } = usePayment();
  const [gateway, setGateway] = useState(order.payment?.gateway || "razorpay");
  const [busy, setBusy] = useState(false);
  const minutes = order.holdExpiresAt ? Math.max(0, Math.ceil((new Date(order.holdExpiresAt) - Date.now()) / 60000)) : 0;

  const retry = async () => {
    setBusy(true);
    try {
      const { data } = await api.retryPayment(order._id, gateway);
      await pay(data);
    } catch (error) {
      notify(error.message, "bad");
      onChange();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel retry">
      <h2>Payment not finished</h2>
      {order.canRetryPayment ? (
        <>
          <p>Your items are held for about {minutes} more minute{minutes === 1 ? "" : "s"}. Pay now to place the order.</p>
          <div className="form-actions">
            <select value={gateway} onChange={(event) => setGateway(event.target.value)} aria-label="Pay with">
              {config.enabledGateways.map((id) => <option key={id} value={id}>{id === "phonepe" ? "PhonePe" : "Razorpay"}</option>)}
            </select>
            <button className="btn" type="button" onClick={retry} disabled={busy}>Pay {formatInr(order.grandTotal)}</button>
          </div>
        </>
      ) : (
        <p>The 15-minute hold has ended. Add the items to your cart again to order.</p>
      )}
      {dialog}
    </section>
  );
}

export function OrderSuccessPage() {
  const { orderId = "" } = useParams();
  const { signedIn } = useStore();
  const { data: order, loading } = useApi(() => api.order(orderId), orderId, { enabled: signedIn });
  if (!signedIn) return <NotSignedIn next={`/orders/${orderId}`} />;
  if (!order) {
    return (
      <main className="shop-page">
        <div className="container">
          <p className="shop-empty">{loading ? "Loading…" : "We could not find that order."}</p>
        </div>
      </main>
    );
  }
  const paid = order.paymentStatus === "paid";
  return (
    <main className="shop-page">
      <div className="container success">
        <p className="success__mark">{paid ? "✓" : "!"}</p>
        <h1>{paid ? "Order placed" : "Payment pending"}</h1>
        <p>
          {paid
            ? `Payment of ${formatInr(order.grandTotal)} received via ${order.payment?.gateway === "phonepe" ? "PhonePe" : "Razorpay"}. `
            : "We have not received the payment yet. "}
          Order <strong>{order.orderNumber}</strong>
          {order.subOrders.length > 1 ? ` ships in ${order.subOrders.length} parts from different sellers.` : "."}
        </p>
        <div className="form-actions">
          <Link className="btn" to={`/orders/${order._id}`}>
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
