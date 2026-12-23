import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { Field, Guard, PageHead, Pill, Status, Toggle } from "../components/ui";
import { AssignPartnerForm, ShipmentStatusForm } from "../components/ShipmentForms";

const blank = { name: "", code: "", contactPhone: "", trackingUrlTemplate: "", isActive: true };

export default function Logistics() {
  const { can } = useAuth();
  return (
    <Guard allow={can("logistics") || can("logistics", "update")} module="logistics">
      <LogisticsDesk />
    </Guard>
  );
}

function LogisticsDesk() {
  const { can, run } = useAuth();
  const canRead = can("logistics");
  const { data, loading, error, reload } = useApi(() => api.listDeliveryPartners(), "partners", { enabled: canRead });
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  async function create(event) {
    event.preventDefault();
    const body = { name: form.name.trim(), code: form.code.trim().toUpperCase(), trackingUrlTemplate: form.trackingUrlTemplate.trim(), isActive: form.isActive };
    if (form.contactPhone.trim()) body.contactPhone = form.contactPhone.trim();
    setBusy(true);
    const result = await run(api.createDeliveryPartner(body));
    setBusy(false);
    if (result) {
      setForm(blank);
      reload();
    }
  }

  return (
    <>
      <PageHead title="Logistics" text="Delivery partners and shipment updates. Partners and status changes can also be made from an order's sub-orders." />
      <div className={can("logistics", "create") ? "split" : ""}>
        {canRead ? (
          <section className="table-wrap">
            <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No delivery partners yet." : ""} />
            {data?.length ? (
              <table>
                <thead><tr><th>Partner</th><th>Code</th><th>Phone</th><th>Tracking URL</th><th>Status</th></tr></thead>
                <tbody>
                  {data.map((item) => (
                    <tr key={item._id}>
                      <td><strong>{item.name}</strong></td>
                      <td><code>{item.code}</code></td>
                      <td>{item.contactPhone || "—"}</td>
                      <td><small className="url-cell" title={item.trackingUrlTemplate}>{item.trackingUrlTemplate}</small></td>
                      <td><Pill status={item.isActive !== false} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </section>
        ) : null}
        {can("logistics", "create") ? (
          <form className="card form" onSubmit={create}>
            <h2>New delivery partner</h2>
            <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={100} required /></Field>
            <Field label="Code" hint="Unique, saved in uppercase."><input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} minLength={2} maxLength={50} placeholder="DELHIVERY" required /></Field>
            <Field label="Contact phone (optional)"><input value={form.contactPhone} onChange={(event) => setForm({ ...form, contactPhone: event.target.value })} placeholder="+911246719500" /></Field>
            <Field label="Tracking URL template" hint="Include {{trackingNumber}} where the AWB goes.">
              <input value={form.trackingUrlTemplate} onChange={(event) => setForm({ ...form, trackingUrlTemplate: event.target.value })} placeholder="https://www.delhivery.com/track/package/{{trackingNumber}}" minLength={5} required />
            </Field>
            <Toggle checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })}>Active</Toggle>
            <button className="btn" type="submit" disabled={busy}>Create partner</button>
          </form>
        ) : null}
      </div>
      {can("logistics", "update") ? (
        <div className="split split--even">
          <section className="card">
            <h2>Assign partner by sub-order ID</h2>
            <AssignPartnerForm partners={canRead ? data : null} showSubOrderField key={data ? "loaded" : "empty"} />
          </section>
          <section className="card">
            <h2>Update shipment by sub-order ID</h2>
            <p className="muted">Marking delivered also approves the affiliate commission on that sub-order.</p>
            <ShipmentStatusForm showSubOrderField />
          </section>
        </div>
      ) : null}
    </>
  );
}
