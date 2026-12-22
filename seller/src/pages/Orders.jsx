import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/vendor";
import { USE_MOCK } from "../api/config";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, dayTime, inr, label, ORDER_GROUPS, refName } from "../utils";
import { Field, Locked, PageHead, Pager, Pill, Status } from "../components/ui";

const TABS = [
  ["all", "All"],
  ["pending", "To pack"],
  ["dispatched", "Shipped"],
  ["completed", "Delivered"],
  ["closed", "Cancelled and returns"],
];

// GET /vendor/orders
export function OrderList() {
  const { active, vendor } = useAuth();
  const [params, setParams] = useSearchParams();
  const group = ORDER_GROUPS[params.get("group")] ? params.get("group") : "all";
  const [filters, set] = useFilters({ search: "", startDate: "", endDate: "" });
  const query = { ...filters, orderStatus: group === "all" ? "" : ORDER_GROUPS[group].join(",") };
  const { data, meta, loading, error, reload } = useApi(() => api.listOrders(query), JSON.stringify(query), { enabled: active });
  const [searchText, setSearchText] = useState("");
  if (!active) return <Locked vendor={vendor} />;

  return (
    <>
      <PageHead title="Orders" text="Only paid orders show here. Pack them, save the package size, then attach the courier and AWB number." />
      <div className="toolbar toolbar--row">
        <form className="search-form" onSubmit={(event) => { event.preventDefault(); set("search", searchText.trim()); }}>
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Order number" aria-label="Search orders" />
          <button className="btn btn--ghost" type="submit">Search</button>
        </form>
        <label className="date-filter">From <input type="date" value={filters.startDate} onChange={(event) => set("startDate", event.target.value)} /></label>
        <label className="date-filter">To <input type="date" value={filters.endDate} onChange={(event) => set("endDate", event.target.value)} /></label>
      </div>
      <div className="tabs gap-bottom" role="tablist" aria-label="Order status">
        {TABS.map(([key, text]) => (
          <button key={key} type="button" role="tab" aria-selected={group === key} className={group === key ? "is-on" : ""} onClick={() => { setParams(key === "all" ? {} : { group: key }); set("page", 1); }}>
            {text}
          </button>
        ))}
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No orders here." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Order</th><th>Items</th><th>Ship to</th><th>Amount</th><th>Status</th><th>Courier</th></tr>
            </thead>
            <tbody>
              {data.map((order) => (
                <tr key={order._id}>
                  <td><Link to={`/orders/${order._id}`}><strong>{order.orderNumber}</strong></Link><small>{day(order.createdAt)}</small></td>
                  <td>{order.items[0]?.title}{order.items.length > 1 ? ` + ${order.items.length - 1} more` : ""}<small>{order.items.reduce((sum, item) => sum + item.quantity, 0)} units</small></td>
                  <td>{order.shipTo.fullName}<small>{order.shipTo.city}, {order.shipTo.pincode}</small></td>
                  <td>{inr(order.subTotal)}</td>
                  <td><Pill status={order.orderStatus} /></td>
                  <td>{refName(order.deliveryPartnerId) || "—"}{order.trackingNumber ? <small>{order.trackingNumber}</small> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

const STEPS = ["received", "processing", "ready_for_dispatch", "partner_assigned", "dispatched", "in_transit", "delivered"];

// GET /vendor/orders/:subOrderId and every vendor action on it.
export function OrderDetail() {
  const { orderId } = useParams();
  const { active, vendor, run } = useAuth();
  const { data: order, loading, error, reload } = useApi(() => api.getOrder(orderId), orderId, { enabled: active });
  if (!active) return <Locked vendor={vendor} />;
  if (!order) return <Status loading={loading} error={error} onRetry={reload} />;

  const status = order.orderStatus;
  const act = async (promise) => {
    if (await run(promise)) reload();
  };
  const reached = STEPS.indexOf(status);

  return (
    <>
      <PageHead title={`Order ${order.orderNumber}`} text={`Placed ${dayTime(order.createdAt)} · paid`}>
        <Pill status={status} />
      </PageHead>
      <p className="muted"><Link to="/orders">← All orders</Link></p>

      {reached >= 0 ? (
        <ol className="steps" aria-label="Order progress">
          {STEPS.map((step, index) => <li key={step} className={index < reached ? "is-done" : index === reached ? "is-now" : ""}>{label(step)}</li>)}
        </ol>
      ) : null}

      <div className="detail-grid">
        <section className="card">
          <h2>Items</h2>
          <table className="plain">
            <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.productId}><td>{item.title}</td><td>{item.quantity}</td><td>{inr(item.unitPrice)}</td><td>{inr(item.totalPrice)}</td></tr>
              ))}
            </tbody>
          </table>
          <dl className="money">
            <div><dt>Order value</dt><dd>{inr(order.subTotal)}</dd></div>
            <div><dt>GadgetBaba commission ({order.commission?.percent}%)</dt><dd>− {inr(order.commission?.amount)}</dd></div>
            <div className="money__total"><dt>You earn</dt><dd>{inr(order.netEarning)}</dd></div>
          </dl>
        </section>

        <section className="card">
          <h2>Ship to</h2>
          <address>
            <strong>{order.shippingAddress.fullName}</strong><br />
            {order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ""}<br />
            {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pincode}<br />
            {order.shippingAddress.phone}
          </address>
          {order.deliveryPartnerId ? (
            <p>
              Courier: <strong>{refName(order.deliveryPartnerId)}</strong> · AWB {order.trackingNumber}
              {order.trackingUrl ? <> · <a href={order.trackingUrl} target="_blank" rel="noreferrer">Track</a></> : null}
            </p>
          ) : null}
          {order.cancellationReason ? <p className="error">Cancelled: {order.cancellationReason}</p> : null}
        </section>
      </div>

      <NextStep order={order} act={act} />

      <section className="card">
        <h2>History</h2>
        <ol className="timeline">
          {[...order.statusHistory].reverse().map((entry, index) => (
            <li key={`${entry.status}-${index}`}>
              <strong>{label(entry.status)}</strong> <span className="muted">by {label(entry.role)} · {dayTime(entry.timestamp)}</span>
              {entry.note ? <p>{entry.note}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

// The one thing the vendor should do next, by status.
function NextStep({ order, act }) {
  const status = order.orderStatus;
  const canCancel = ["received", "processing", "ready_for_dispatch"].includes(status);
  return (
    <section className="card next-step">
      <h2>Next step</h2>
      {status === "received" ? (
        <>
          <p>Check stock and start packing.</p>
          <button className="btn" type="button" onClick={() => act(api.setOrderStatus(order._id, { status: "processing" }))}>Start processing</button>
        </>
      ) : null}
      {status === "processing" ? <PackageForm order={order} act={act} ready /> : null}
      {status === "ready_for_dispatch" ? (
        <>
          <p>The package is ready. Book it with a courier, then enter the courier and AWB number.</p>
          <PackageForm order={order} act={act} />
          <ShipmentForm order={order} act={act} />
        </>
      ) : null}
      {status === "partner_assigned" ? (
        <>
          <p>Hand the package to {refName(order.deliveryPartnerId)}, then mark it dispatched.</p>
          <div className="row-actions">
            <button className="btn" type="button" onClick={() => act(api.setOrderStatus(order._id, { status: "dispatched" }))}>Mark dispatched</button>
          </div>
          <ShipmentForm order={order} act={act} change />
        </>
      ) : null}
      {["dispatched", "in_transit"].includes(status) ? (
        <>
          <p>The courier updates this order from here on.</p>
          {USE_MOCK ? <button className="btn btn--ghost" type="button" onClick={() => act(api.demoCourierScan(order._id))}>Demo: play next courier scan</button> : null}
        </>
      ) : null}
      {["delivered", "cancelled", "return_requested", "returned"].includes(status) ? <p className="muted">Nothing to do. This order is {label(status).toLowerCase()}.</p> : null}
      {canCancel ? <CancelForm order={order} act={act} /> : null}
    </section>
  );
}

// PUT /vendor/orders/:id/package, then (when `ready`) PATCH status ready_for_dispatch.
function PackageForm({ order, act, ready = false }) {
  const start = order.package || order.defaultPackage || {};
  const [form, setForm] = useState({});
  useEffect(() => {
    setForm({ weightGrams: String(start.weightGrams ?? ""), lengthCm: String(start.lengthCm ?? ""), widthCm: String(start.widthCm ?? ""), heightCm: String(start.heightCm ?? ""), packageCount: String(start.packageCount ?? 1) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order._id, order.package]);
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value.replace(/[^\d.]/g, "") }));

  async function submit(event) {
    event.preventDefault();
    const body = { weightGrams: Number(form.weightGrams), lengthCm: Number(form.lengthCm), widthCm: Number(form.widthCm), heightCm: Number(form.heightCm), packageCount: Number.parseInt(form.packageCount, 10) || 1 };
    await act(
      (async () => {
        const saved = await api.savePackage(order._id, body);
        return ready ? api.setOrderStatus(order._id, { status: "ready_for_dispatch" }) : saved;
      })(),
    );
  }

  return (
    <form className="inline-form package-form" onSubmit={submit}>
      <p className="muted">{ready ? "Enter the packed weight and box size. We filled it from the product details." : "Package"}</p>
      <div className="form-grid form-grid--5">
        <Field label="Weight (g)"><input value={form.weightGrams || ""} onChange={update("weightGrams")} inputMode="decimal" required /></Field>
        <Field label="Length (cm)"><input value={form.lengthCm || ""} onChange={update("lengthCm")} inputMode="decimal" required /></Field>
        <Field label="Width (cm)"><input value={form.widthCm || ""} onChange={update("widthCm")} inputMode="decimal" required /></Field>
        <Field label="Height (cm)"><input value={form.heightCm || ""} onChange={update("heightCm")} inputMode="decimal" required /></Field>
        <Field label="Boxes"><input value={form.packageCount || ""} onChange={update("packageCount")} inputMode="numeric" required /></Field>
      </div>
      <button className={ready ? "btn" : "btn btn--ghost"} type="submit">{ready ? "Save and mark ready for dispatch" : "Update package"}</button>
    </form>
  );
}

// POST /vendor/orders/:id/shipment
function ShipmentForm({ order, act, change = false }) {
  const partners = useApi(() => api.deliveryPartners(), "partners");
  const [partnerId, setPartnerId] = useState(order.deliveryPartnerId?._id || "");
  const [awb, setAwb] = useState(order.trackingNumber || "");
  const [open, setOpen] = useState(!change);

  if (!open) return <button className="text-btn" type="button" onClick={() => setOpen(true)}>Change courier or AWB</button>;
  return (
    <form className="inline-form" onSubmit={(event) => { event.preventDefault(); act(api.attachShipment(order._id, { deliveryPartnerId: partnerId, trackingNumber: awb.trim() })); }}>
      <div className="form-grid">
        <Field label="Courier">
          <select value={partnerId} onChange={(event) => setPartnerId(event.target.value)} required>
            <option value="">{partners.loading ? "Loading…" : "Choose a courier"}</option>
            {(partners.data || []).map((partner) => <option key={partner._id} value={partner._id}>{partner.name}</option>)}
          </select>
        </Field>
        <Field label="AWB / tracking number"><input value={awb} onChange={(event) => setAwb(event.target.value)} required minLength={2} /></Field>
      </div>
      <button className="btn" type="submit">{change ? "Save courier" : "Attach courier"}</button>
    </form>
  );
}

// PATCH /vendor/orders/:id/cancel
function CancelForm({ order, act }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) return <p><button className="text-btn text-btn--danger" type="button" onClick={() => setOpen(true)}>Cancel this order</button></p>;
  return (
    <form className="inline-form" onSubmit={(event) => { event.preventDefault(); act(api.cancelOrder(order._id, reason.trim())); }}>
      <Field label="Why are you cancelling?" hint="The customer sees this and gets a full refund. Stock goes back to your products.">
        <input value={reason} onChange={(event) => setReason(event.target.value)} required minLength={3} placeholder="Out of stock" />
      </Field>
      <div className="row-actions">
        <button className="btn btn--danger" type="submit">Cancel order</button>
        <button className="btn btn--ghost" type="button" onClick={() => setOpen(false)}>Keep order</button>
      </div>
    </form>
  );
}
