import { useEffect, useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { day, toNumber } from "../utils";
import { Field, Guard, PageHead, Pill, Select, Status, Toggle } from "../components/ui";

const FIELDS = [
  ["defaultVendorCommissionPercent", "Default vendor commission %", { min: 0, max: 100, step: 0.1 }],
  ["defaultAffiliateCommissionPercent", "Default affiliate commission %", { min: 0, max: 100, step: 0.1 }],
  ["flatShippingRate", "Flat shipping rate ₹", { min: 0, step: 1 }],
  ["freeShippingThreshold", "Free shipping above ₹", { min: 0, step: 1 }],
];

const asForm = (config) => Object.fromEntries(FIELDS.map(([key]) => [key, config?.[key] === undefined || config?.[key] === null ? "" : String(config[key])]));

export default function Settings() {
  const { can, isSuper } = useAuth();
  const canRead = can("systemConfig");
  return (
    <Guard allow={isSuper || canRead || can("systemConfig", "update")} module="systemConfig">
      <PageHead title="Settings" text="Platform defaults, customer email templates and notification checks." />
      <div className="split split--even">
        <SystemConfig />
        {isSuper ? <TestNotification /> : null}
      </div>
      {canRead ? <EmailTemplates /> : null}
    </Guard>
  );
}

function SystemConfig() {
  const { can, run } = useAuth();
  const canRead = can("systemConfig");
  const canUpdate = can("systemConfig", "update");
  const config = useApi(() => api.getSystemConfig(), "system-config", { enabled: canRead });
  const [form, setForm] = useState(asForm(null));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (config.data) setForm(asForm(config.data));
  }, [config.data]);

  const current = asForm(config.data);
  const changed = FIELDS.filter(([key]) => form[key] !== current[key] && toNumber(form[key]) !== undefined);

  async function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries(changed.map(([key]) => [key, Number(form[key])]));
    setBusy(true);
    const result = await run(api.updateSystemConfig(body));
    setBusy(false);
    if (result) {
      if (canRead) config.reload();
      else setForm(asForm(null));
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>System configuration</h2>
      {canRead ? (
        <p className="muted">{config.data?.updatedAt ? `Last changed ${day(config.data.updatedAt)}.` : "Current values."}</p>
      ) : (
        <p className="muted">Your role cannot read the current values (systemConfig.read). Fill in only what you want to change.</p>
      )}
      <Status loading={config.loading && !config.data} error={config.error} onRetry={config.reload} />
      {FIELDS.map(([key, text, limits]) => (
        <Field key={key} label={text}>
          <input type="number" {...limits} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} disabled={!canUpdate} />
        </Field>
      ))}
      {canUpdate ? (
        <div className="row-actions">
          <button className="btn" type="submit" disabled={busy || changed.length === 0}>Save changes</button>
          {changed.length && canRead ? <button className="btn btn--ghost" type="button" onClick={() => setForm(current)}>Undo</button> : null}
        </div>
      ) : <p className="muted">View only: changing these needs systemConfig.update.</p>}
    </form>
  );
}

function EmailTemplates() {
  const { can } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.listEmailTemplates(), "email-templates");
  const [openKey, setOpenKey] = useState(null);
  const canUpdate = can("systemConfig", "update");

  return (
    <section className="card">
      <h2>Email templates</h2>
      <p className="muted">Transactional emails sent to customers and vendors. Placeholders such as {"{{name}}"} and {"{{orderNumber}}"} are filled in when the email is sent.</p>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No templates yet." : ""} />
      <div className="stack">
        {(data || []).map((template) => (
          <div key={template.key} className="template">
            <div className="section-head">
              <div>
                <strong>{template.name || template.key}</strong>
                <p className="muted"><code>{template.key}</code> · {template.subject}</p>
              </div>
              <div className="row-actions">
                <Pill status={template.isActive !== false} />
                <button className="text-btn" type="button" onClick={() => setOpenKey(openKey === template.key ? null : template.key)}>
                  {openKey === template.key ? "Close" : canUpdate ? "Edit" : "View"}
                </button>
              </div>
            </div>
            {openKey === template.key ? (
              <TemplateForm template={template} canUpdate={canUpdate} onDone={() => { setOpenKey(null); reload(); }} />
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function TemplateForm({ template, canUpdate, onDone }) {
  const { run } = useAuth();
  const initial = { name: template.name || "", subject: template.subject || "", body: template.body || "", isActive: template.isActive !== false };
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const body = {};
    for (const key of ["name", "subject", "body"]) if (form[key] !== initial[key]) body[key] = form[key].trim();
    if (form.isActive !== initial.isActive) body.isActive = form.isActive;
    if (!Object.keys(body).length) {
      onDone();
      return;
    }
    setBusy(true);
    const result = await run(api.updateEmailTemplate(template.key, body));
    setBusy(false);
    if (result) onDone();
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} disabled={!canUpdate} /></Field>
        <Field label="Subject"><input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} disabled={!canUpdate} required /></Field>
      </div>
      <Field label="Body"><textarea rows="6" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} disabled={!canUpdate} required /></Field>
      {canUpdate ? (
        <>
          <Toggle checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })}>Send this email</Toggle>
          <div><button className="btn" type="submit" disabled={busy}>Save template</button></div>
        </>
      ) : null}
    </form>
  );
}

function TestNotification() {
  const { run } = useAuth();
  const [form, setForm] = useState({ type: "email", recipient: "", message: "System notification health check" });
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    await run(api.sendTestNotification({ type: form.type, recipient: form.recipient.trim(), message: form.message.trim() }));
    setBusy(false);
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Send test notification</h2>
      <p className="muted">Checks that the SMS or email gateway delivers. Super admin only.</p>
      <Field label="Channel"><Select value={form.type} onChange={(value) => setForm({ ...form, type: value })} options={[["email", "Email"], ["sms", "SMS"]]} ariaLabel="Channel" /></Field>
      <Field label={form.type === "email" ? "Email address" : "Phone number"}>
        <input value={form.recipient} onChange={(event) => setForm({ ...form, recipient: event.target.value })} placeholder={form.type === "email" ? "admin@gadgetbaba.com" : "+919876543210"} minLength={3} required />
      </Field>
      <Field label="Message"><textarea value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} minLength={2} required /></Field>
      <div><button className="btn" type="submit" disabled={busy}>Send test</button></div>
    </form>
  );
}
