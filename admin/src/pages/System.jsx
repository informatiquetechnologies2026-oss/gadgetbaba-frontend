import { useState } from "react";
import { MODULES, ROLES, roleById } from "../data/roles";
import { useAdmin } from "../context/Store";
import { Field, Guard, PageHead, Pill } from "../components/ui";

export function Team() {
  const { state, createAdmin, setAdminActive, setAccess } = useAdmin();
  const [form, setForm] = useState({ name: "", email: "", roleId: "orders" });
  const [error, setError] = useState("");
  const [roleId, setRoleId] = useState("kyc");
  const editable = ROLES.filter((role) => role.id !== "super");
  const selected = state.access[roleId] || [];

  function submit(event) {
    event.preventDefault();
    const message = createAdmin(form);
    setError(message);
    if (!message) setForm({ name: "", email: "", roleId: form.roleId });
  }

  function toggle(moduleId) {
    const next = selected.includes(moduleId) ? selected.filter((item) => item !== moduleId) : [...selected, moduleId];
    setAccess(roleId, next);
  }

  return (
    <Guard module="team">
      <PageHead title="Team" text="Create a sub-admin and choose which modules that role can open. Super Admin always keeps every module." />
      <div className="split">
        <section className="card">
          <h2>Accounts</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
              <tbody>
                {ROLES.map((role) => (
                  <tr key={role.id}><td>{role.name}</td><td>{role.email}</td><td>{role.title}</td><td><Pill status="active">System</Pill></td></tr>
                ))}
                {state.team.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.email}</td>
                    <td>{roleById(item.roleId)?.title}</td>
                    <td><button className="text-btn" type="button" onClick={() => setAdminActive(item.id, !item.active)}>{item.active ? "Deactivate" : "Activate"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form className="form" onSubmit={submit}>
            <h2>New sub-admin</h2>
            <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
            <Field label="Email"><input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
            <Field label="Role">
              <select value={form.roleId} onChange={(event) => setForm({ ...form, roleId: event.target.value })}>
                {editable.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}
              </select>
            </Field>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn" type="submit">Create account</button>
          </form>
        </section>
        <section className="card">
          <h2>Role access</h2>
          <Field label="Role">
            <select value={roleId} onChange={(event) => setRoleId(event.target.value)}>
              {editable.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}
            </select>
          </Field>
          <div className="checks">
            {MODULES.filter(([id]) => id !== "dashboard").map(([id, label]) => (
              <label key={id} className="check">
                <input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)} />
                {label}
              </label>
            ))}
          </div>
          <p className="muted">Dashboard stays on for every role. Changes apply the next time that role opens the panel.</p>
        </section>
      </div>
    </Guard>
  );
}

export function Settings() {
  const { state, saveSettings, resetDemo } = useAdmin();
  const [settings, setSettings] = useState(state.settings);
  const [templates, setTemplates] = useState(state.templates);

  function submit(event) {
    event.preventDefault();
    saveSettings(settings, templates);
  }

  return (
    <Guard module="settings">
      <PageHead title="Settings" text="Commission, support contact, cash on delivery, and the email subjects this demo stores locally." />
      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Default commission %">
            <input value={settings.commission} onChange={(event) => setSettings({ ...settings, commission: event.target.value })} />
          </Field>
          <Field label="Support email">
            <input value={settings.supportEmail} onChange={(event) => setSettings({ ...settings, supportEmail: event.target.value })} />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={settings.cod} onChange={(event) => setSettings({ ...settings, cod: event.target.checked })} />
          Cash on delivery
        </label>
        <h2>Email subjects</h2>
        {templates.map((item, index) => (
          <Field key={item.id} label={item.name}>
            <input value={item.subject} onChange={(event) => setTemplates(templates.map((template, templateIndex) => templateIndex === index ? { ...template, subject: event.target.value } : template))} />
          </Field>
        ))}
        <div className="row-actions">
          <button className="btn" type="submit">Save settings</button>
          <button className="btn btn--ghost" type="button" onClick={resetDemo}>Reset demo data</button>
        </div>
      </form>
    </Guard>
  );
}
