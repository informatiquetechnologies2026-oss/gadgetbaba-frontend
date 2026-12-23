import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, inr, refName, toNumber } from "../utils";
import { Field, Guard, PageHead, Pager, Pill, SearchBox, Select, Status, Toggle } from "../components/ui";

const blankCoupon = { code: "", discountType: "percentage", discountValue: "", maxDiscountAmount: "", minOrderAmount: "", usageLimit: "", validFrom: "", validUntil: "", isActive: true };

const isoFromLocal = (value) => (value ? new Date(value).toISOString() : undefined);
const localFromIso = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const discountText = (coupon) => (coupon.discountType === "percentage" ? `${coupon.discountValue}% off` : `${inr(coupon.discountValue)} off`);

export function Coupons() {
  const { can } = useAuth();
  return (
    <Guard allow={can("systemConfig") || can("systemConfig", "create")} module="systemConfig">
      <CouponDesk />
    </Guard>
  );
}

function CouponDesk() {
  const { can } = useAuth();
  const canList = can("systemConfig");
  const canCreate = can("systemConfig", "create");
  const canUpdate = can("systemConfig", "update");
  const [filters, set] = useFilters({ isActive: "", search: "" });
  const list = useApi(() => api.listCoupons(filters), JSON.stringify(filters), { enabled: canList });
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(!canList);

  return (
    <>
      <PageHead title="Coupons" text="Promo codes for checkout, with how often each has been used.">
        {canCreate && !creating ? <button className="btn" type="button" onClick={() => { setEditing(null); setCreating(true); }}>New coupon</button> : null}
      </PageHead>
      {creating && canCreate ? <CouponCreateForm onClose={canList ? () => setCreating(false) : null} onDone={() => { if (canList) setCreating(false); list.reload(); }} /> : null}
      {editing ? <CouponEditForm coupon={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); list.reload(); }} /> : null}
      {canList ? (
        <>
          <div className="toolbar">
            <SearchBox value={filters.search} onSearch={(value) => set("search", value)} placeholder="Search coupon code" />
            <Select value={filters.isActive} onChange={(value) => set("isActive", value)} options={[["true", "Active"], ["false", "Inactive"]]} all="Any status" ariaLabel="Coupon status" />
          </div>
          <Status loading={list.loading && !list.data} error={list.error} onRetry={list.reload} empty={list.data?.length === 0 ? "No coupons match these filters." : ""} />
          {list.data?.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Used</th><th>Valid</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {list.data.map((coupon) => (
                    <tr key={coupon._id}>
                      <td><strong>{coupon.code}</strong></td>
                      <td>{discountText(coupon)}{coupon.maxDiscountAmount ? <small>up to {inr(coupon.maxDiscountAmount)}</small> : null}</td>
                      <td>{coupon.minOrderAmount ? inr(coupon.minOrderAmount) : "—"}</td>
                      <td>{coupon.usedCount ?? 0}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ""}</td>
                      <td>{day(coupon.validFrom)}<small>to {day(coupon.validUntil)}</small></td>
                      <td><Pill status={coupon.isActive !== false} />{new Date(coupon.validUntil) < new Date() ? <small>Expired</small> : null}</td>
                      <td>{canUpdate ? <button className="text-btn" type="button" onClick={() => { setCreating(false); setEditing(coupon); }}>Edit</button> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <Pager meta={list.meta} onPage={(page) => set("page", page)} />
        </>
      ) : <p className="muted state">Your role can create coupons but not list them (needs systemConfig.read).</p>}
    </>
  );
}

function CouponCreateForm({ onClose, onDone }) {
  const { run } = useAuth();
  const [form, setForm] = useState(blankCoupon);
  const [busy, setBusy] = useState(false);
  const percent = form.discountType === "percentage";
  const field = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }) });

  async function submit(event) {
    event.preventDefault();
    const body = {
      code: form.code.trim().toUpperCase(),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      validUntil: isoFromLocal(form.validUntil),
      isActive: form.isActive,
    };
    const optional = {
      maxDiscountAmount: toNumber(form.maxDiscountAmount),
      minOrderAmount: toNumber(form.minOrderAmount),
      usageLimit: toNumber(form.usageLimit),
      validFrom: isoFromLocal(form.validFrom),
    };
    for (const [key, value] of Object.entries(optional)) if (value !== undefined) body[key] = value;
    setBusy(true);
    const result = await run(api.createCoupon(body));
    setBusy(false);
    if (result) {
      setForm(blankCoupon);
      onDone();
    }
  }

  return (
    <form className="card form editor" onSubmit={submit}>
      <div className="section-head">
        <h2>New coupon</h2>
        {onClose ? <button className="text-btn text-btn--muted" type="button" onClick={onClose}>Close</button> : null}
      </div>
      <div className="form-grid">
        <Field label="Code" hint="3-30 characters, saved in uppercase."><input {...field("code")} minLength={3} maxLength={30} placeholder="GADGET15" required /></Field>
        <Field label="Discount type"><Select value={form.discountType} onChange={(value) => setForm({ ...form, discountType: value })} options={[["percentage", "Percentage"], ["flat", "Flat amount"]]} ariaLabel="Discount type" /></Field>
        <Field label={percent ? "Discount %" : "Discount ₹"}><input type="number" min="0.01" max={percent ? 100 : undefined} step="0.01" {...field("discountValue")} required /></Field>
        <Field label="Max discount ₹ (optional)"><input type="number" min="0.01" step="0.01" {...field("maxDiscountAmount")} /></Field>
        <Field label="Minimum order ₹ (optional)"><input type="number" min="0" step="1" {...field("minOrderAmount")} /></Field>
        <Field label="Usage limit (optional)"><input type="number" min="1" step="1" {...field("usageLimit")} /></Field>
        <Field label="Valid from (optional)" hint="Defaults to now."><input type="datetime-local" {...field("validFrom")} /></Field>
        <Field label="Valid until"><input type="datetime-local" {...field("validUntil")} required /></Field>
      </div>
      <Toggle checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })}>Active</Toggle>
      <div className="row-actions">
        <button className="btn" type="submit" disabled={busy}>Create coupon</button>
      </div>
    </form>
  );
}

// PATCH /admin/coupons/:couponId. Code, type and start date cannot change; blank limits mean "no limit".
function CouponEditForm({ coupon, onClose, onDone }) {
  const { run } = useAuth();
  const initial = {
    discountValue: String(coupon.discountValue ?? ""),
    maxDiscountAmount: coupon.maxDiscountAmount == null ? "" : String(coupon.maxDiscountAmount),
    minOrderAmount: String(coupon.minOrderAmount ?? 0),
    usageLimit: coupon.usageLimit == null ? "" : String(coupon.usageLimit),
    validUntil: localFromIso(coupon.validUntil),
    isActive: coupon.isActive !== false,
  };
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const percent = coupon.discountType === "percentage";
  const field = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }) });

  async function submit(event) {
    event.preventDefault();
    const body = {};
    const changed = (key) => form[key] !== initial[key];
    if (changed("discountValue")) body.discountValue = Number(form.discountValue);
    if (changed("maxDiscountAmount")) body.maxDiscountAmount = toNumber(form.maxDiscountAmount) ?? null;
    if (changed("minOrderAmount")) body.minOrderAmount = toNumber(form.minOrderAmount) ?? 0;
    if (changed("usageLimit")) body.usageLimit = toNumber(form.usageLimit) ?? null;
    if (changed("validUntil")) body.validUntil = isoFromLocal(form.validUntil);
    if (changed("isActive")) body.isActive = form.isActive;
    if (!Object.keys(body).length) {
      onClose();
      return;
    }
    setBusy(true);
    const result = await run(api.updateCoupon(coupon._id, body));
    setBusy(false);
    if (result) onDone();
  }

  return (
    <form className="card form editor" onSubmit={submit}>
      <div className="section-head">
        <h2>Edit {coupon.code}</h2>
        <button className="text-btn text-btn--muted" type="button" onClick={onClose}>Close</button>
      </div>
      <div className="form-grid">
        <Field label={percent ? "Discount %" : "Discount ₹"}><input type="number" min="0.01" max={percent ? 100 : undefined} step="0.01" {...field("discountValue")} required /></Field>
        <Field label="Max discount ₹" hint="Blank for no cap."><input type="number" min="0.01" step="0.01" {...field("maxDiscountAmount")} /></Field>
        <Field label="Minimum order ₹"><input type="number" min="0" step="1" {...field("minOrderAmount")} /></Field>
        <Field label="Usage limit" hint={`Blank for unlimited. Used ${coupon.usedCount ?? 0} times so far.`}><input type="number" min="1" step="1" {...field("usageLimit")} /></Field>
        <Field label="Valid until"><input type="datetime-local" {...field("validUntil")} required /></Field>
      </div>
      <Toggle checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })}>Active</Toggle>
      <div className="row-actions">
        <button className="btn" type="submit" disabled={busy}>Save coupon</button>
        <button className="btn btn--ghost" type="button" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

export function Affiliates() {
  const { can } = useAuth();
  return (
    <Guard allow={can("affiliates") || can("affiliates", "update")} module="affiliates">
      <AffiliateDesk />
    </Guard>
  );
}

function AffiliateDesk() {
  const { can } = useAuth();
  const canRead = can("affiliates");
  const canUpdate = can("affiliates", "update");
  const [filters, set] = useFilters({ isActive: "", search: "" });
  const list = useApi(() => api.listAffiliates(filters), JSON.stringify(filters), { enabled: canRead });
  const [selected, setSelected] = useState(null);

  return (
    <>
      <PageHead title="Affiliates" text="Referral partners, their clicks and conversions, and payouts of approved commission." />
      {canRead ? (
        <>
          <div className="toolbar">
            <SearchBox value={filters.search} onSearch={(value) => set("search", value)} placeholder="Search name, email or referral code" />
            <Select value={filters.isActive} onChange={(value) => set("isActive", value)} options={[["true", "Active"], ["false", "Blocked"]]} all="Any status" ariaLabel="Affiliate status" />
          </div>
          <Status loading={list.loading && !list.data} error={list.error} onRetry={list.reload} empty={list.data?.length === 0 ? "No affiliates match these filters." : ""} />
          {list.data?.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Affiliate</th><th>Referral code</th><th>Clicks</th><th>Orders</th><th>Owed</th><th>Paid</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {list.data.map((affiliate) => (
                    <tr key={affiliate._id}>
                      <td><strong>{refName(affiliate.userId)}</strong><small>{affiliate.userId?.email}</small></td>
                      <td><code>{affiliate.referralCode}</code></td>
                      <td>{affiliate.totalClicks ?? affiliate.clicks ?? 0}</td>
                      <td>{affiliate.totalConversions ?? affiliate.orders ?? 0}</td>
                      <td>{inr(affiliate.pendingEarnings)}</td>
                      <td>{inr(affiliate.paidEarnings)}</td>
                      <td><Pill status={affiliate.userId?.isActive !== false}>{affiliate.userId?.isActive === false ? "Blocked" : "Active"}</Pill></td>
                      <td><button className="text-btn" type="button" onClick={() => setSelected(selected?._id === affiliate._id ? null : affiliate)}>{selected?._id === affiliate._id ? "Close" : "Commissions"}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <Pager meta={list.meta} onPage={(page) => set("page", page)} />
          {selected ? <Commissions key={selected._id} affiliate={selected} canPay={canUpdate} onPaid={list.reload} /> : null}
        </>
      ) : null}
      {canUpdate ? <CommissionRules /> : null}
      {canUpdate && !canRead ? <ManualPayout /> : null}
    </>
  );
}

function Commissions({ affiliate, canPay, onPaid }) {
  const { run } = useAuth();
  const [filters, set] = useFilters({ status: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listAffiliateCommissions(affiliate._id, filters), JSON.stringify(filters));
  const [picked, setPicked] = useState([]);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const approved = (data || []).filter((item) => item.status === "approved");
  const total = approved.filter((item) => picked.includes(item._id)).reduce((sum, item) => sum + item.amount, 0);

  const toggle = (id) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  async function pay(event) {
    event.preventDefault();
    setBusy(true);
    const result = await run(api.processPayout({ affiliateId: affiliate._id, commissionIds: picked, payoutReference: reference.trim() }));
    setBusy(false);
    if (result) {
      setPicked([]);
      setReference("");
      reload();
      onPaid();
    }
  }

  return (
    <section className="card">
      <div className="section-head">
        <div>
          <h2>Commissions · {refName(affiliate.userId)}</h2>
          <p className="muted">Commission is approved when its sub-order is delivered. Only approved commission can be paid.</p>
        </div>
        <Select value={filters.status} onChange={(value) => set("status", value)} options={["pending", "approved", "paid", "cancelled"]} all="Any status" ariaLabel="Commission status" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No commissions in this view." : ""} />
      {data?.length ? (
        <table className="compact picks">
          <thead><tr><th></th><th>Order</th><th>Sub-order</th><th>Earned</th><th>Amount</th><th>Status</th><th>Payout ref</th></tr></thead>
          <tbody>
            {data.map((item) => (
              <tr key={item._id}>
                <td>{canPay && item.status === "approved" ? <input type="checkbox" checked={picked.includes(item._id)} onChange={() => toggle(item._id)} aria-label={`Pay commission on ${item.masterOrderId?.orderNumber || item._id}`} /> : null}</td>
                <td>{item.masterOrderId?.orderNumber || "—"}</td>
                <td>{item.subOrderId?.orderStatus ? <Pill status={item.subOrderId.orderStatus} /> : "—"}</td>
                <td>{day(item.createdAt)}</td>
                <td>{inr(item.amount)}</td>
                <td><Pill status={item.status} /></td>
                <td>{item.payoutReference || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <Pager meta={meta} onPage={(page) => set("page", page)} />
      {canPay && approved.length ? (
        <form className="inline-form" onSubmit={pay}>
          <Field label="Payout reference" hint="UTR or NEFT reference, at least 3 characters.">
            <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="NEFT-UTR-992837465" minLength={3} required />
          </Field>
          <button className="btn" type="submit" disabled={busy || !picked.length}>{picked.length ? `Pay ${inr(total)} (${picked.length})` : "Tick commissions to pay"}</button>
        </form>
      ) : null}
    </section>
  );
}

function CommissionRules() {
  const { can, run } = useAuth();
  const config = useApi(() => api.getSystemConfig(), "system-config", { enabled: can("systemConfig") });
  const [rules, setRules] = useState({ defaultAffiliateCommissionPercent: "", defaultVendorCommissionPercent: "" });
  const [busy, setBusy] = useState(false);
  const current = config.data;

  async function saveRules(event) {
    event.preventDefault();
    const body = {};
    for (const [key, value] of Object.entries(rules)) if (toNumber(value) !== undefined) body[key] = Number(value);
    if (!Object.keys(body).length) return;
    setBusy(true);
    const result = await run(api.updateCommissionRules(body));
    setBusy(false);
    if (result) {
      setRules({ defaultAffiliateCommissionPercent: "", defaultVendorCommissionPercent: "" });
      config.reload();
    }
  }

  return (
    <form className="card form" onSubmit={saveRules}>
      <h2>Commission rules</h2>
      <p className="muted">Leave a field blank to keep its current value.</p>
      <div className="form-grid">
        <Field label="Default affiliate commission %" hint={current ? `Now ${current.defaultAffiliateCommissionPercent}%` : undefined}>
          <input type="number" min="0" max="100" step="0.1" value={rules.defaultAffiliateCommissionPercent} onChange={(event) => setRules({ ...rules, defaultAffiliateCommissionPercent: event.target.value })} />
        </Field>
        <Field label="Default vendor commission %" hint={current ? `Now ${current.defaultVendorCommissionPercent}%` : undefined}>
          <input type="number" min="0" max="100" step="0.1" value={rules.defaultVendorCommissionPercent} onChange={(event) => setRules({ ...rules, defaultVendorCommissionPercent: event.target.value })} />
        </Field>
      </div>
      <button className="btn" type="submit" disabled={busy || (!rules.defaultAffiliateCommissionPercent && !rules.defaultVendorCommissionPercent)}>Save rules</button>
    </form>
  );
}

// For a role with affiliates.update but not affiliates.read, which cannot list commissions.
function ManualPayout() {
  const { run } = useAuth();
  const [payout, setPayout] = useState({ affiliateId: "", commissionIds: "", payoutReference: "" });
  const [busy, setBusy] = useState(false);

  async function pay(event) {
    event.preventDefault();
    const commissionIds = payout.commissionIds.split(/[\s,]+/).map((item) => item.trim()).filter(Boolean);
    setBusy(true);
    const result = await run(api.processPayout({ affiliateId: payout.affiliateId.trim(), commissionIds, payoutReference: payout.payoutReference.trim() }));
    setBusy(false);
    if (result) setPayout({ affiliateId: "", commissionIds: "", payoutReference: "" });
  }

  return (
    <form className="card form" onSubmit={pay}>
      <h2>Process payout</h2>
      <p className="muted">Your role cannot list affiliates (affiliates.read), so enter the IDs.</p>
      <Field label="Affiliate profile ID"><input value={payout.affiliateId} onChange={(event) => setPayout({ ...payout, affiliateId: event.target.value })} placeholder="24-character ObjectId" required /></Field>
      <Field label="Commission IDs" hint="One per line, or separated by commas."><textarea value={payout.commissionIds} onChange={(event) => setPayout({ ...payout, commissionIds: event.target.value })} required /></Field>
      <Field label="Payout reference"><input value={payout.payoutReference} onChange={(event) => setPayout({ ...payout, payoutReference: event.target.value })} placeholder="NEFT-UTR-992837465" minLength={3} required /></Field>
      <button className="btn" type="submit" disabled={busy}>Mark as paid</button>
    </form>
  );
}
