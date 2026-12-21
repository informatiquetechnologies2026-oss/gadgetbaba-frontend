import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, inr, label, refName } from "../utils";
import { Field, Guard, PageHead, Pager, Pill, Select, Status } from "../components/ui";

// Return requests from customers. GET/PATCH /admin/returns are proposed in the
// customer API doc and are not in admin API v1.1.0 yet; demo mode answers them.
const RETURN_STATUSES = ["requested", "approved", "rejected", "picked_up", "received", "refunded"];
const NEXT = {
  requested: [["approved", "Approve return"], ["rejected", "Reject"]],
  approved: [["picked_up", "Mark picked up"]],
  picked_up: [["received", "Mark received at warehouse"]],
  received: [["refunded", "Refund"]],
};

export default function Returns() {
  return (
    <Guard module="orders">
      <ReturnQueue />
    </Guard>
  );
}

function ReturnQueue() {
  const { can } = useAuth();
  const [filters, set] = useFilters({ status: "requested" });
  const { data, meta, loading, error, reload } = useApi(() => api.listReturns(filters), JSON.stringify(filters));

  return (
    <>
      <PageHead title="Returns" text="Approve or reject a return, then follow the pickup to the refund. A refund restores stock and cancels the affiliate commission on that item." />
      <div className="toolbar">
        <Select value={filters.status} onChange={(value) => set("status", value)} options={RETURN_STATUSES} all="All returns" ariaLabel="Return status" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No returns in this view." : ""} />
      <div className="stack">
        {(data || []).map((row) => <ReturnCard key={row._id} row={row} canAct={can("orders", "update")} onDone={reload} />)}
      </div>
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

function ReturnCard({ row, canAct, onDone }) {
  const { run } = useAuth();
  const itemTotal = row.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const [remarks, setRemarks] = useState("");
  const [refund, setRefund] = useState(String(row.refundAmount || itemTotal));
  const [busy, setBusy] = useState(false);
  const actions = NEXT[row.status] || [];

  async function act(action) {
    setBusy(true);
    const body = { action, ...(remarks.trim() ? { remarks: remarks.trim() } : {}), ...(action === "refunded" ? { refundAmount: Number(refund) } : {}) };
    const result = await run(api.updateReturn(row._id, body));
    setBusy(false);
    if (result) {
      setRemarks("");
      onDone();
    }
  }

  return (
    <article className="card">
      <div className="section-head">
        <div>
          <h2>{row.returnNumber}</h2>
          <p className="muted">
            Order <Link to={`/orders/${row.masterOrderId}`}>{row.orderNumber || row.masterOrderId}</Link> · {refName(row.customerId)} · sold by {refName(row.vendorId)} · requested {day(row.createdAt)}
          </p>
        </div>
        <Pill status={row.status} />
      </div>
      <ul className="lines">
        {row.items.map((item) => (
          <li key={item.productId}>
            <span>{item.title} × {item.quantity}</span>
            <strong>{inr(item.unitPrice * item.quantity)}</strong>
          </li>
        ))}
      </ul>
      <dl className="facts">
        <div><dt>Reason</dt><dd>{label(row.reason)}</dd></div>
        <div><dt>Customer says</dt><dd>{row.comments || "—"}</dd></div>
        <div><dt>{row.status === "refunded" ? "Refunded" : "Refund due"}</dt><dd>{inr(row.status === "refunded" ? row.refundAmount : itemTotal)}</dd></div>
      </dl>
      {row.remarks ? <p className="muted">Remarks: {row.remarks}</p> : null}
      <details>
        <summary>History</summary>
        <ul className="lines">
          {row.history.map((entry, index) => (
            <li key={index}><span><Pill status={entry.status} /> {entry.note}</span><small>{day(entry.timestamp)}</small></li>
          ))}
        </ul>
      </details>
      {canAct && actions.length ? (
        <>
          <Field label="Remarks" hint={row.status === "requested" ? "Required to reject. The customer sees them." : "Optional."}>
            <textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder={row.status === "requested" ? "Pickup booked with Delhivery for tomorrow." : ""} />
          </Field>
          {row.status === "received" ? (
            <Field label="Refund amount" hint={`Up to ${inr(itemTotal)}, the item total.`}>
              <input value={refund} onChange={(event) => setRefund(event.target.value)} inputMode="numeric" />
            </Field>
          ) : null}
          <div className="row-actions">
            {actions.map(([action, text]) => (
              <button
                key={action}
                className={action === "rejected" ? "btn btn--ghost btn--danger" : "btn"}
                type="button"
                disabled={busy || (action === "rejected" && remarks.trim().length < 3)}
                onClick={() => act(action)}
              >
                {text}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </article>
  );
}
