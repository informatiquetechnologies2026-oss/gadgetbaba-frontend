import { useState } from "react";
import { useSeller } from "../context/Store";
import { Field, PageHead } from "../components/ui";

export default function Profile() {
  const { shop, updateProfile, resetDemo } = useSeller();
  const { user } = shop;
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone,
    business: user.business,
    gst: user.gst,
    city: user.city,
  });
  const [error, setError] = useState("");

  function update(key) {
    return (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  function submit(event) {
    event.preventDefault();
    setError(updateProfile(form));
  }

  return (
    <>
      <PageHead title="Profile" text="Business details shown to GadgetBaba. Email stays with the login." />
      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Contact name"><input value={form.name} onChange={update("name")} /></Field>
          <Field label="Mobile"><input value={form.phone} onChange={update("phone")} inputMode="numeric" /></Field>
          <Field label="Business name"><input value={form.business} onChange={update("business")} /></Field>
          <Field label="City"><input value={form.city} onChange={update("city")} /></Field>
          <Field label="GSTIN"><input value={form.gst} onChange={update("gst")} /></Field>
          <Field label="Email"><input value={user.email} disabled /></Field>
        </div>
        {error ? <p className="error">{error}</p> : null}
        <div className="row-actions">
          <button className="btn" type="submit">Save profile</button>
          <button className="btn btn--ghost" type="button" onClick={resetDemo}>Reset demo data</button>
        </div>
      </form>
    </>
  );
}
