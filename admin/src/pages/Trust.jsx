import { useState } from "react";
import { useAdmin } from "../context/Store";
import { Field, Guard, PageHead, Pill } from "../components/ui";

export function Kyc() {
  const { state, reviewKyc } = useAdmin();
  const [notes, setNotes] = useState({});
  const queue = state.vendors.filter((item) => item.kyc !== "approved");

  return (
    <Guard module="kyc">
      <PageHead title="KYC" text="Approve, reject, or ask for a clearer document. Approval activates the vendor." />
      <div className="stack">
        {queue.length === 0 ? <section className="card">No KYC files waiting.</section> : queue.map((item) => (
          <article key={item.id} className="card">
            <div className="section-head">
              <div>
                <h2>{item.business}</h2>
                <p className="muted">{item.owner} · {item.city} · onboarded by {item.executive}</p>
              </div>
              <Pill status={item.kyc} />
            </div>
            <dl className="facts">
              <div><dt>PAN</dt><dd>{item.pan}</dd></div>
              <div><dt>Bank</dt><dd>{item.bank}</dd></div>
              <div><dt>Account</dt><dd>{item.accountNo}</dd></div>
              <div><dt>IFSC</dt><dd>{item.ifsc}</dd></div>
              <div><dt>Document</dt><dd>{item.doc}</dd></div>
            </dl>
            {item.note ? <p className="muted">{item.note}</p> : null}
            <Field label="Note to vendor">
              <input value={notes[item.id] || ""} onChange={(event) => setNotes({ ...notes, [item.id]: event.target.value })} placeholder="Optional note" />
            </Field>
            <div className="row-actions">
              <button className="btn" type="button" onClick={() => reviewKyc(item.id, "approved", notes[item.id] || "Approved.")}>Approve</button>
              <button className="btn btn--ghost" type="button" onClick={() => reviewKyc(item.id, "correction", notes[item.id] || "Please correct the document.")}>Request correction</button>
              <button className="btn btn--ghost" type="button" onClick={() => reviewKyc(item.id, "rejected", notes[item.id] || "KYC rejected.")}>Reject</button>
            </div>
          </article>
        ))}
      </div>
    </Guard>
  );
}

export function Onboarding() {
  const { state } = useAdmin();
  const mine = state.session.roleId === "onboarding" ? state.session.name : "";
  const rows = state.onboarding.filter((item) => !mine || item.name === mine);
  const vendors = state.vendors.filter((item) => !mine || item.executive === mine);

  return (
    <Guard module="onboarding">
      <PageHead title="Onboarding" text={mine ? "Your assigned vendors and this month's numbers." : "Executive-wise onboarding for the current month."} />
      <div className="stats">
        {rows.map((item) => (
          <article key={item.id} className="card stat">
            <span>{item.name}</span>
            <strong>{item.activated}/{item.assigned}</strong>
            <small>{item.submitted} KYC submitted · {item.month}</small>
          </article>
        ))}
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Vendor</th><th>City</th><th>Executive</th><th>KYC</th><th>Account</th></tr></thead>
          <tbody>
            {vendors.map((item) => (
              <tr key={item.id}>
                <td>{item.business}</td>
                <td>{item.city}</td>
                <td>{item.executive}</td>
                <td><Pill status={item.kyc} /></td>
                <td><Pill status={item.account} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
