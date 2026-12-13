import { useState } from "react";
import { useSeller } from "../context/Store";
import { Field, PageHead, Pill } from "../components/ui";

export default function Kyc() {
  const { shop, submitKyc } = useSeller();
  const { kyc } = shop.user;
  const locked = kyc.status === "approved" || kyc.status === "submitted";
  const [form, setForm] = useState({
    pan: kyc.pan,
    bank: kyc.bank,
    account: kyc.account,
    ifsc: kyc.ifsc,
    doc: kyc.doc,
  });
  const [error, setError] = useState("");

  function update(key) {
    return (event) => {
      const file = event.target.files?.[0]?.name;
      setForm((current) => ({ ...current, [key]: file || event.target.value }));
    };
  }

  function submit(event) {
    event.preventDefault();
    setError(submitKyc(form));
  }

  return (
    <>
      <PageHead title="KYC" text="PAN, bank account and GST document. Approval activates the shop.">
        <Pill status={kyc.status} />
      </PageHead>
      {kyc.note ? <p className={kyc.status === "rejected" ? "error banner-note" : "banner-note"}>{kyc.note}</p> : null}
      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="PAN"><input value={form.pan} onChange={update("pan")} disabled={locked} /></Field>
          <Field label="Bank"><input value={form.bank} onChange={update("bank")} disabled={locked} /></Field>
          <Field label="Account number"><input value={form.account} onChange={update("account")} disabled={locked} /></Field>
          <Field label="IFSC"><input value={form.ifsc} onChange={update("ifsc")} disabled={locked} /></Field>
        </div>
        <Field label="GST or identity document">
          <input type="file" accept="image/*,.pdf" onChange={update("doc")} disabled={locked} />
          {form.doc ? <small>Attached: {form.doc}</small> : null}
        </Field>
        {error ? <p className="error">{error}</p> : null}
        {locked ? <p className="muted">{kyc.status === "approved" ? "This account is verified." : "Submitted. An admin reviews it from the admin portal."}</p> : <button className="btn" type="submit">Submit KYC</button>}
      </form>
    </>
  );
}
