import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { partners } from "../data/seed";
import { useSeller } from "../context/Store";
import { inr, orderTotal, statusLabel } from "../utils";
import { Field, Locked, PageHead, Pill } from "../components/ui";

const steps = ["placed", "processing", "ready", "dispatched", "delivered"];

export function OrderList() {
  const { shop, active } = useSeller();
  const [status, setStatus] = useState("all");
  if (!active) return <Locked />;
  const orders = shop.orders.filter((order) => status === "all" || order.status === status);

  return (
    <>
      <PageHead title="Orders" text="Move an order from placed to dispatched. Transit and delivery are updated by GadgetBaba logistics." />
      <div className="toolbar">
        <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {steps.map((item) => <option key={item} value={item}>{statusLabel[item]}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Order</th><th>Placed</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th></tr>
          </thead>
          <tbody>
            {orders.length === 0 ? <tr><td colSpan="6">No orders in this view.</td></tr> : orders.map((order) => (
              <tr key={order.id}>
                <td><Link to={`/orders/${order.id}`}>{order.id}</Link></td>
                <td>{order.placed}</td>
                <td>{order.customer}</td>
                <td>{order.payment}</td>
                <td>{inr(orderTotal(order))}</td>
                <td><Pill status={order.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function OrderDetail() {
  const { orderId } = useParams();
  const { shop, active, advanceOrder } = useSeller();
  const order = shop.orders.find((item) => item.id === orderId);
  const [partner, setPartner] = useState(partners[0]);
  const [awb, setAwb] = useState("");
  const [error, setError] = useState("");
  if (!active) return <Locked />;
  if (!order) return <section className="card locked"><h1>Order not found</h1></section>;

  const next = { placed: "processing", processing: "ready", ready: "dispatched" }[order.status];

  function submit(event) {
    event.preventDefault();
    setError(advanceOrder(order.id, { partner, awb }));
  }

  return (
    <>
      <PageHead title={order.id} text={`${order.placed} · ${order.payment}`}>
        <Pill status={order.status} />
      </PageHead>
      <div className="split">
        <section className="card">
          <h2>Items</h2>
          <ul className="lines">
            {order.items.map((item) => (
              <li key={item.name}>
                <span>{item.name} × {item.qty}</span>
                <strong>{inr(item.price * item.qty)}</strong>
              </li>
            ))}
          </ul>
          <p className="total"><span>Total</span><strong>{inr(orderTotal(order))}</strong></p>
          <h2>Ship to</h2>
          <p>{order.customer}<br />{order.address}<br />{order.phone}</p>
        </section>
        <section className="card">
          <h2>Fulfilment</h2>
          <ol className="steps">
            {steps.map((step) => (
              <li key={step} className={step === order.status ? "is-current" : steps.indexOf(step) < steps.indexOf(order.status) ? "is-done" : ""}>
                {statusLabel[step]}
              </li>
            ))}
          </ol>
          {order.partner ? <p>Partner {order.partner}{order.awb ? ` · AWB ${order.awb}` : ""}</p> : null}
          {next ? (
            <form onSubmit={submit}>
              {next === "dispatched" ? (
                <>
                  <Field label="Delivery partner">
                    <select value={partner} onChange={(event) => setPartner(event.target.value)}>
                      {partners.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </Field>
                  <Field label="AWB"><input value={awb} onChange={(event) => setAwb(event.target.value)} placeholder="GBDL10221" /></Field>
                </>
              ) : null}
              {error ? <p className="error">{error}</p> : null}
              <button className="btn" type="submit">Mark {statusLabel[next].toLowerCase()}</button>
            </form>
          ) : (
            <p className="muted">This order is with logistics or already delivered. Later updates happen in the admin portal.</p>
          )}
        </section>
      </div>
    </>
  );
}
