import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { Field, Select } from "./ui";

const SHIPMENT_STATUSES = ["dispatched", "in_transit", "delivered"];

// POST /logistics/assign. `partners` comes from GET /admin/delivery-partners;
// without logistics.read the partner ID is typed in instead.
export function AssignPartnerForm({ subOrderId, partners, onDone, showSubOrderField = false }) {
  const { run } = useAuth();
  const active = (partners || []).filter((item) => item.isActive !== false);
  const [form, setForm] = useState({ subOrderId: subOrderId || "", deliveryPartnerId: active[0]?._id || "", trackingNumber: "" });
  const [busy, setBusy] = useState(false);
  const partnerId = form.deliveryPartnerId || active[0]?._id || "";

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    const result = await run(api.assignDeliveryPartner({ subOrderId: (subOrderId || form.subOrderId).trim(), deliveryPartnerId: partnerId.trim(), trackingNumber: form.trackingNumber.trim() }));
    setBusy(false);
    if (result) {
      setForm({ ...form, trackingNumber: "" });
      onDone?.(result.data);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      {showSubOrderField ? (
        <Field label="Sub-order ID"><input value={form.subOrderId} onChange={(event) => setForm({ ...form, subOrderId: event.target.value })} placeholder="24-character ObjectId" required /></Field>
      ) : null}
      <Field label="Delivery partner">
        {partners ? (
          <Select value={partnerId} onChange={(value) => setForm({ ...form, deliveryPartnerId: value })} options={active.map((item) => [item._id, `${item.name} (${item.code})`])} ariaLabel="Delivery partner" />
        ) : (
          <input value={form.deliveryPartnerId} onChange={(event) => setForm({ ...form, deliveryPartnerId: event.target.value })} placeholder="Delivery partner ID" required />
        )}
      </Field>
      <Field label="Tracking number"><input value={form.trackingNumber} onChange={(event) => setForm({ ...form, trackingNumber: event.target.value })} placeholder="AWB987654321" minLength={2} required /></Field>
      <button className="btn" type="submit" disabled={busy || !partnerId}>Assign partner</button>
    </form>
  );
}

// PATCH /logistics/shipments/:subOrderId/status
export function ShipmentStatusForm({ subOrderId, onDone, showSubOrderField = false }) {
  const { run } = useAuth();
  const [form, setForm] = useState({ subOrderId: subOrderId || "", status: "dispatched", note: "" });
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const body = { status: form.status };
    if (form.note.trim()) body.note = form.note.trim();
    setBusy(true);
    const result = await run(api.updateShipmentStatus((subOrderId || form.subOrderId).trim(), body));
    setBusy(false);
    if (result) {
      setForm({ ...form, note: "" });
      onDone?.(result.data);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      {showSubOrderField ? (
        <Field label="Sub-order ID"><input value={form.subOrderId} onChange={(event) => setForm({ ...form, subOrderId: event.target.value })} placeholder="24-character ObjectId" required /></Field>
      ) : null}
      <Field label="New status"><Select value={form.status} onChange={(value) => setForm({ ...form, status: value })} options={SHIPMENT_STATUSES} ariaLabel="Shipment status" /></Field>
      <Field label="Note (optional)"><input value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Delivered and signed by customer" /></Field>
      <button className="btn" type="submit" disabled={busy}>Update status</button>
    </form>
  );
}

// PATCH /admin/sub-orders/:subOrderId/status (orders.update). Only offers the moves the
// current status allows: received -> processing -> ready_for_dispatch, and cancel before dispatch.
const NEXT = {
  received: ["processing", "ready_for_dispatch", "cancelled"],
  processing: ["ready_for_dispatch", "cancelled"],
  ready_for_dispatch: ["cancelled"],
  partner_assigned: ["cancelled"],
};

export function nextOrderStatuses(current) {
  return NEXT[current] || [];
}

export function SubOrderStatusForm({ subOrderId, current, onDone }) {
  const { run } = useAuth();
  const options = nextOrderStatuses(current);
  const [form, setForm] = useState({ status: "", cancellationReason: "", note: "" });
  const [busy, setBusy] = useState(false);
  const status = options.includes(form.status) ? form.status : "";
  if (!options.length) return null;

  async function submit(event) {
    event.preventDefault();
    const body = { status };
    if (status === "cancelled") body.cancellationReason = form.cancellationReason.trim();
    if (form.note.trim()) body.note = form.note.trim();
    setBusy(true);
    const result = await run(api.updateSubOrderStatus(subOrderId, body));
    setBusy(false);
    if (result) {
      setForm({ status: "", cancellationReason: "", note: "" });
      onDone?.(result.data);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label="Move to"><Select value={status} onChange={(value) => setForm({ ...form, status: value })} options={options} all="Choose a status" ariaLabel="New sub-order status" /></Field>
      {status === "cancelled" ? (
        <Field label="Cancellation reason" hint="Cancelling puts the stock back and cancels affiliate commission. If every sub-order of a paid order is cancelled, the order is marked refunded.">
          <input value={form.cancellationReason} onChange={(event) => setForm({ ...form, cancellationReason: event.target.value })} placeholder="Vendor could not fulfil" minLength={3} required />
        </Field>
      ) : null}
      <Field label="Note (optional)"><input value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} maxLength={300} placeholder="Packed and labelled" /></Field>
      <button className={status === "cancelled" ? "btn btn--danger" : "btn"} type="submit" disabled={busy || !status}>{status === "cancelled" ? "Cancel sub-order" : "Update status"}</button>
    </form>
  );
}
