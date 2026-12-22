import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, refName } from "../utils";
import { Field, Guard, PageHead, Pager, Pill, Select, Status } from "../components/ui";

// Vendors ask for categories that do not exist yet. Approving creates the category.
// GET /admin/category-requests (categories.read), PATCH (categories.create).
export default function CategoryRequests() {
  return (
    <Guard module="categories">
      <RequestQueue />
    </Guard>
  );
}

function RequestQueue() {
  const { can } = useAuth();
  const [filters, set] = useFilters({ status: "pending" });
  const { data, meta, loading, error, reload } = useApi(() => api.listCategoryRequests(filters), JSON.stringify(filters));

  return (
    <>
      <PageHead title="Category requests" text="Sellers ask for a category when theirs is missing. Approving creates it straight away with the commission you set." />
      <div className="toolbar">
        <Select value={filters.status} onChange={(value) => set("status", value)} options={["pending", "approved", "rejected"]} all="All requests" ariaLabel="Request status" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No requests in this view." : ""} />
      <div className="stack">
        {(data || []).map((row) => <RequestCard key={row._id} row={row} canReview={can("categories", "create")} onDone={reload} />)}
      </div>
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

function RequestCard({ row, canReview, onDone }) {
  const { run } = useAuth();
  const [remarks, setRemarks] = useState("");
  const [commission, setCommission] = useState(String(row.parentId?.commissionPercent ?? 10));
  const [busy, setBusy] = useState(false);

  async function review(action) {
    setBusy(true);
    const body = { action, remarks: remarks.trim(), ...(action === "approved" && commission !== "" ? { commissionPercent: Number(commission) } : {}) };
    const result = await run(api.reviewCategoryRequest(row._id, body));
    setBusy(false);
    if (result) onDone();
  }

  return (
    <article className="card">
      <div className="section-head">
        <div>
          <h2>{row.name}</h2>
          <p className="muted">
            {row.parentId ? `Under ${refName(row.parentId)}` : "New main category"} · asked by {refName(row.vendorId)} · {day(row.createdAt)}
          </p>
        </div>
        <Pill status={row.status} />
      </div>
      <p>{row.reason}</p>
      {row.remarks ? <p className="muted">Remarks: {row.remarks}</p> : null}
      {row.status === "pending" && canReview ? (
        <>
          <div className="form-grid">
            <Field label="Remarks" hint="Required. The seller sees them.">
              <input value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Added under Accessories" />
            </Field>
            <Field label="Commission % if approved" hint={row.parentId ? `Parent category charges ${row.parentId.commissionPercent ?? "—"}%.` : "Platform default is 10%."}>
              <input value={commission} onChange={(event) => setCommission(event.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" />
            </Field>
          </div>
          <div className="row-actions">
            <button className="btn" type="button" disabled={busy || remarks.trim().length < 2} onClick={() => review("approved")}>Approve and create category</button>
            <button className="btn btn--ghost" type="button" disabled={busy || remarks.trim().length < 2} onClick={() => review("rejected")}>Reject</button>
          </div>
        </>
      ) : null}
    </article>
  );
}
