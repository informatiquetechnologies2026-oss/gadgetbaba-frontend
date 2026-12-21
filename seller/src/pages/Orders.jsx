import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { partners } from "../data/seed";
import { useSeller } from "../context/Store";
import { inr, orderTotal, statusLabel } from "../utils";
import { Field, Locked, PageHead, Pill } from "../components/ui";
import { ORDER_GROUPS } from "./Dashboard";

const steps = ["placed", "processing", "ready", "dispatched", "in_transit", "out_for_delivery", "delivered"];
const GROUP_LABELS = [["all", "All"], ["pending", "Pending"], ["dispatched", "Dispatched"], ["completed", "Completed"]];

export function OrderList() {
  const { shop, active } = useSeller();
  const [params, setParams] = useSearchParams();
  const group = ORDER_GROUPS[params.get("group")] ? params.get("group") : "all";
  if (!active) return <Locked />;
  const inGroup = (order, key) => key === "all" || ORDER_GROUPS[key].includes(order.status);
  const orders = shop.orders.filter((order) => inGroup(order, group));

  return (
    <>
      <PageHead title="Orders" text="Prepare an order and hand it to the courier. After dispatch you can follow it here until it is delivered." />
      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Order group">
          {GROUP_LABELS.map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={group === key} className={group === key ? "is-on" : ""} onClick={() => setParams(key === "all" ? {} : { group: key })}>
              {text} <span>{shop.orders.filter((order) => inGroup(order, key)).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Order</th><th>Placed</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th><th>Courier</th></tr>
          </thead>
          <tbody>
            {orders.length === 0 ? <tr><td colSpan="7">No orders in this view.</td></tr> : orders.map((order) => (
              <tr key={order.id}>
                <td><Link to={`/orders/${order.id}`}>{order.id}</Link></td>
                <td>{order.placed}</td>
                <td>{order.customer}</td>
                <td>{order.payment}</td>
                <td>{inr(orderTotal(order))}</td>
                <td><Pill status={order.status} /></td>
                <td>{order.partner ? <>{order.partner}<small>{order.awb}</small></> : "—"}</td>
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
  const { shop, active, advanceOrder, simulateCourier } = useSeller();
  const order = shop.orders.find((item) => item.id === orderId);
  const [partner, setPartner] = useState(partners[0]);
  const [awb, setAwb] = useState("");
  const [error, setError] = useState("");
  if (!active) return <Locked />;
  if (!order) return <section className="card locked"><h1>Order not found</h1></section>;

  const next = { placed: "processing", processing: "ready", ready: "dispatched" }[order.status];
  const current = steps.indexOf(order.status);
  const withCourier = ["dispatched", "in_transit", "out_for_delivery"].includes(order.status);
  const tracking = [...(order.tracking || [])].reverse();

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
          {order.partner || tracking.length ? (
            <>
              <h2 className="gap-top">Tracking</h2>
              {order.partner ? <p className="muted">{order.partner} · AWB {order.awb}</p> : null}
              <ol className="track">
                {tracking.map((entry, index) => (
                  <li key={`${entry.at}-${index}`} className={index === 0 ? "is-latest" : ""}>
                    <strong>{statusLabel[entry.status] || entry.status}</strong>
                    <span>{entry.note}</span>
                    <small>{entry.at}</small>
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </section>
        <section className="card">
          <h2>Fulfilment</h2>
          <ol className="steps">
            {steps.map((step, index) => (
              <li key={step} className={index === current ? "is-current" : index < current ? "is-done" : ""}>
                {statusLabel[step]}
              </li>
            ))}
          </ol>
          {next ? (
            <form className="stack-form" onSubmit={submit}>
              {next === "dispatched" ? (
                <>
                  <Field label="Delivery partner">
                    <select value={partner} onChange={(event) => setPartner(event.target.value)}>
                      {partners.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </Field>
                  <Field label="AWB (tracking number)"><input value={awb} onChange={(event) => setAwb(event.target.value)} placeholder="GBDL10221" /></Field>
                </>
              ) : null}
              {error ? <p className="error">{error}</p> : null}
              <button className="btn" type="submit">Mark {statusLabel[next].toLowerCase()}</button>
            </form>
          ) : withCourier ? (
            <>
              <p className="muted">The courier updates this order. New scans show in Tracking.</p>
              <button className="btn btn--ghost" type="button" onClick={() => simulateCourier(order.id)}>Play next courier scan (demo)</button>
            </>
          ) : (
            <p className="muted">Delivered. Returns, if any, are handled by GadgetBaba.</p>
          )}
        </section>
      </div>
    </>
  );
}
