import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, label, refName } from "../utils";
import { Field, Guard, PageHead, Pager, Pill, SearchBox, Select, Status, Toggle } from "../components/ui";

const KYC_STATUSES = ["not_submitted", "pending", "approved", "rejected", "correction_required"];

// Executives for the filter come from GET /admin/users?roleType=sub_admin, which needs users.read.
function useExecutives() {
  const { can } = useAuth();
  const allowed = can("users");
  const { data } = useApi(() => api.listUsers({ roleType: "sub_admin", limit: 100 }), "executives", { enabled: allowed });
  return allowed ? data || [] : null;
}

export function Vendors() {
  return (
    <Guard module="vendors">
      <VendorList />
    </Guard>
  );
}

function VendorList() {
  const { can, run, isSuper } = useAuth();
  const executives = useExecutives();
  const [filters, set] = useFilters({ kycStatus: "", isStoreActive: "", executiveId: "", search: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listVendors(filters), JSON.stringify(filters));
  const canUpdate = can("vendors", "update");
  const mine = filters.executiveId === "me";

  async function toggle(vendor) {
    if (await run(api.setVendorStatus(vendor._id, !vendor.isStoreActive))) reload();
  }

  // PATCH /admin/vendors/:vendorId/executive is proposed in the vendor API doc (PDF section 16).
  async function assign(vendor, executiveId) {
    if (!executiveId || executiveId === vendor.onboardedByExecutiveId?._id) return;
    if (await run(api.assignVendorExecutive(vendor._id, executiveId))) reload();
  }

  return (
    <>
      <PageHead title="Vendors" text="Vendor stores. Search matches store name, business name, GSTIN and PAN." />
      <div className="toolbar">
        <SearchBox value={filters.search} onSearch={(value) => set("search", value)} placeholder="Search store, business, GSTIN or PAN" />
        <Select value={filters.kycStatus} onChange={(value) => set("kycStatus", value)} options={KYC_STATUSES} all="Any KYC status" ariaLabel="KYC status" />
        <Select value={filters.isStoreActive} onChange={(value) => set("isStoreActive", value)} options={[["true", "Store active"], ["false", "Store inactive"]]} all="Any store status" ariaLabel="Store status" />
        {executives && !mine ? (
          <Select value={filters.executiveId} onChange={(value) => set("executiveId", value)} options={executives.map((item) => [item._id, item.name])} all="Any executive" ariaLabel="Onboarded by" />
        ) : null}
        {!isSuper ? <Toggle checked={mine} onChange={(checked) => set("executiveId", checked ? "me" : "")}>Only my vendors</Toggle> : null}
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No vendors match these filters." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Store</th><th>Owner</th><th>GSTIN / PAN</th><th>Executive</th><th>Joined</th><th>KYC</th><th>Store</th><th></th></tr></thead>
            <tbody>
              {data.map((vendor) => (
                <tr key={vendor._id}>
                  <td><strong>{vendor.storeName}</strong><small>{vendor.businessName}</small></td>
                  <td>{refName(vendor.userId)}<small>{vendor.userId?.phone}</small></td>
                  <td>{vendor.gstin || "—"}<small>{vendor.pan || "—"}</small></td>
                  <td>
                    {canUpdate && executives ? (
                      <select className="inline-select" value={vendor.onboardedByExecutiveId?._id || ""} onChange={(event) => assign(vendor, event.target.value)} aria-label={`Executive for ${vendor.storeName}`}>
                        {!vendor.onboardedByExecutiveId ? <option value="">Not assigned</option> : null}
                        {/* The live API sets the creating admin, who is not a sub-admin, so list them too. */}
                        {vendor.onboardedByExecutiveId && !executives.some((item) => item._id === vendor.onboardedByExecutiveId._id) ? <option value={vendor.onboardedByExecutiveId._id}>{refName(vendor.onboardedByExecutiveId)}</option> : null}
                        {executives.filter((item) => item.isActive || item._id === vendor.onboardedByExecutiveId?._id).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                      </select>
                    ) : refName(vendor.onboardedByExecutiveId)}
                  </td>
                  <td>{day(vendor.createdAt)}</td>
                  <td><Pill status={vendor.kycStatus} /></td>
                  <td><Pill status={vendor.isStoreActive} /></td>
                  <td>
                    {canUpdate ? <button className="text-btn" type="button" onClick={() => toggle(vendor)}>{vendor.isStoreActive ? "Deactivate" : "Activate"}</button> : null}
                  </td>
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

export function Kyc() {
  return (
    <Guard module="kyc">
      <KycQueue />
    </Guard>
  );
}

function KycQueue() {
  const { can } = useAuth();
  const [filters, set] = useFilters({ kycStatus: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listKycSubmissions(filters), JSON.stringify(filters));

  return (
    <>
      <PageHead title="KYC" text="Approving activates the store. Rejecting deactivates it. Remarks are required for every decision." />
      <div className="toolbar">
        <Select value={filters.kycStatus} onChange={(value) => set("kycStatus", value)} options={KYC_STATUSES} all="All submitted" ariaLabel="KYC status" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No KYC submissions in this view." : ""} />
      <div className="stack">
        {(data || []).map((vendor) => <KycCard key={vendor._id} vendor={vendor} canReview={can("kyc", "update")} onDone={reload} />)}
      </div>
      <Pager meta={meta} onPage={(page) => set("page", page)} />
    </>
  );
}

function KycCard({ vendor, canReview, onDone }) {
  const { run } = useAuth();
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const documents = Array.isArray(vendor.kycDocuments) ? vendor.kycDocuments : [];

  async function review(action) {
    setBusy(true);
    const result = await run(api.reviewKyc(vendor._id, { action, remarks: remarks.trim() }));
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
          <h2>{vendor.storeName}</h2>
          <p className="muted">{vendor.businessName} · {refName(vendor.userId)} · onboarded by {refName(vendor.onboardedByExecutiveId)}</p>
        </div>
        <Pill status={vendor.kycStatus} />
      </div>
      <dl className="facts">
        <div><dt>GSTIN</dt><dd>{vendor.gstin || "—"}</dd></div>
        <div><dt>PAN</dt><dd>{vendor.pan || "—"}</dd></div>
        <div><dt>Store</dt><dd>{vendor.isStoreActive ? "Active" : "Inactive"}</dd></div>
      </dl>
      {documents.length ? (
        <div className="docs">
          {documents.map((doc) => (
            doc.url ? (
              <a key={doc._id || doc.s3Key} className="btn btn--ghost" href={doc.url} target="_blank" rel="noreferrer" title={doc.s3Key}>{label(doc.docType)}</a>
            ) : (
              <span key={doc._id || doc.s3Key} className="pill pill--mute" title={doc.s3Key}>{label(doc.docType)} (no link)</span>
            )
          ))}
        </div>
      ) : <p className="muted">No documents uploaded.</p>}
      {vendor.kycRemarks ? <p className="muted">Last remarks: {vendor.kycRemarks}</p> : null}
      {canReview ? (
        <>
          <Field label="Remarks to vendor" hint="Required, at least 2 characters.">
            <textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="GSTIN, PAN and cancelled cheque verified." />
          </Field>
          <div className="row-actions">
            <button className="btn" type="button" disabled={busy || remarks.trim().length < 2} onClick={() => review("approved")}>Approve</button>
            <button className="btn btn--ghost" type="button" disabled={busy || remarks.trim().length < 2} onClick={() => review("correction_required")}>Request correction</button>
            <button className="btn btn--ghost btn--danger" type="button" disabled={busy || remarks.trim().length < 2} onClick={() => review("rejected")}>Reject</button>
          </div>
        </>
      ) : null}
    </article>
  );
}
