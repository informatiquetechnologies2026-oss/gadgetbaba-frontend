import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { partners, statuses } from "../data/seed";
import { useAdmin } from "../context/Store";
import { inr, statusLabel } from "../utils";
import { Field, Guard, PageHead, Pill } from "../components/ui";

const steps = ["placed", "processing", "ready", "dispatched", "in_transit", "delivered"];

function OrderTable({ orders }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Vendor</th><th>Partner</th><th>Total</th><th>Status</th></tr></thead>
        <tbody>
          {orders.length === 0 ? <tr><td colSpan="7">No orders in this view.</td></tr> : orders.map((order) => (
            <tr key={order.id}>
              <td><Link to={`/orders/${order.id}`}>{order.id}</Link></td>
              <td>{order.placed}</td>
              <td>{order.customer}<small>{order.city}</small></td>
              <td>{order.vendor}</td>
              <td>{order.partner || "—"}{order.awb ? <small>{order.awb}</small> : null}</td>
              <td>{inr(order.total)}</td>
              <td><Pill status={order.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Orders() {
  const { state } = useAdmin();
  const [status, setStatus] = useState("all");
  const orders = state.orders.filter((order) => status === "all" || order.status === status);

  return (
    <Guard module="orders">
      <PageHead title="Orders" text="Every marketplace order, from placed to delivered." />
      <div className="toolbar">
        <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {statuses.map((item) => <option key={item} value={item}>{statusLabel[item]}</option>)}
        </select>
      </div>
      <OrderTable orders={orders} />
    </Guard>
  );
}

export function Logistics() {
  const { state } = useAdmin();
  const orders = state.orders.filter((order) => ["ready", "dispatched", "in_transit"].includes(order.status));

  return (
    <Guard module="logistics">
      <PageHead title="Logistics" text="Assign a delivery partner once the seller marks an order ready." />
      <OrderTable orders={orders} />
    </Guard>
  );
}

export function OrderDetail() {
  const { orderId } = useParams();
  const { state, can, updateOrder } = useAdmin();
  const order = state.orders.find((item) => item.id === orderId);
  const [form, setForm] = useState(() => order ? { status: order.status, partner: order.partner || partners[0], awb: order.awb } : null);
  if (!can("orders") && !can("logistics")) {
    return <Guard module="orders">{null}</Guard>;
  }
  if (!order || !form) return <section className="card locked"><h1>Order not found</h1></section>;

  function submit(event) {
    event.preventDefault();
    updateOrder(order.id, { status: form.status, partner: form.partner, awb: form.awb.trim() });
  }

  return (
    <>
      <PageHead title={order.id} text={`${order.placed} · ${order.payment} · ${order.vendor}`}>
        <Pill status={order.status} />
      </PageHead>
      <div className="split">
        <section className="card">
          <h2>Items</h2>
          <ul className="lines">
            {order.items.map((item) => (
              <li key={item.name}><span>{item.name} × {item.qty}</span><strong>{inr(item.price * item.qty)}</strong></li>
            ))}
          </ul>
          <p className="total"><span>Total</span><strong>{inr(order.total)}</strong></p>
          <h2>Customer</h2>
          <p>{order.customer}<br />{order.city}</p>
        </section>
        <section className="card">
          <h2>Shipment</h2>
          {order.status === "cancelled" ? <p className="error">This order is cancelled.</p> : (
            <ol className="steps">
              {steps.map((step) => (
                <li key={step} className={step === order.status ? "is-current" : steps.indexOf(step) < steps.indexOf(order.status) ? "is-done" : ""}>{statusLabel[step]}</li>
              ))}
            </ol>
          )}
          <form onSubmit={submit}>
            <Field label="Status">
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                {statuses.map((item) => <option key={item} value={item}>{statusLabel[item]}</option>)}
              </select>
            </Field>
            <Field label="Delivery partner">
              <select value={form.partner} onChange={(event) => setForm({ ...form, partner: event.target.value })}>
                {partners.map((item) => <option key={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="AWB"><input value={form.awb} onChange={(event) => setForm({ ...form, awb: event.target.value })} /></Field>
            <button className="btn" type="submit">Save shipment</button>
          </form>
        </section>
      </div>
    </>
  );
}
