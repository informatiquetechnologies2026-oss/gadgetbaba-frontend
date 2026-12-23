import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { ACTIONS, MODULE_KEYS, MODULE_LABELS, emptyPermissions, normalizePermissions } from "../permissions";
import { day, refName } from "../utils";
import { Field, Guard, PageHead, Pill, Select, Status } from "../components/ui";

export default function Access() {
  const { can, isSuper } = useAuth();
  return (
    <Guard allow={isSuper || can("systemConfig")} module="systemConfig">
      <Roles />
      {isSuper ? <SubAdmins /> : null}
    </Guard>
  );
}

function summary(permissions) {
  const granted = MODULE_KEYS.filter((key) => ACTIONS.some((action) => permissions?.[key]?.[action]));
  return granted.length ? granted.map((key) => MODULE_LABELS[key]).join(", ") : "No modules";
}

function Roles() {
  const { isSuper, run } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.listRoles(), "roles");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", permissions: emptyPermissions() });
  const [busy, setBusy] = useState(false);

  function open(role) {
    setEditing(role || "new");
    setForm(role ? { name: role.name, description: role.description || "", permissions: normalizePermissions(role.permissions) } : { name: "", description: "", permissions: emptyPermissions() });
  }

  function flip(module, action) {
    setForm((current) => {
      const permissions = normalizePermissions(current.permissions);
      permissions[module][action] = !permissions[module][action];
      // Any write permission implies read, so the admin can see what they change.
      if (action !== "read" && permissions[module][action]) permissions[module].read = true;
      return { ...current, permissions };
    });
  }

  async function submit(event) {
    event.preventDefault();
    const body = { name: form.name.trim(), description: form.description.trim(), permissions: form.permissions };
    setBusy(true);
    const result = await run(editing === "new" ? api.createRole(body) : api.updateRole(editing._id, body));
    setBusy(false);
    if (result) {
      setEditing(null);
      reload();
    }
  }

  return (
    <>
      <PageHead title="Roles & sub-admins" text="Roles hold read, create, update and delete permissions for each of the 11 modules. Super admins bypass every check.">
        {isSuper && !editing ? <button className="btn" type="button" onClick={() => open(null)}>New role</button> : null}
      </PageHead>
      {editing ? (
        <form className="card form" onSubmit={submit}>
          <h2>{editing === "new" ? "New role" : `Edit ${editing.name}`}</h2>
          <div className="form-grid">
            <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={100} required /></Field>
            <Field label="Description (optional)"><input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={300} /></Field>
          </div>
          <div className="table-wrap">
            <table className="compact matrix">
              <thead><tr><th>Module</th>{ACTIONS.map((action) => <th key={action}>{action}</th>)}</tr></thead>
              <tbody>
                {MODULE_KEYS.map((module) => (
                  <tr key={module}>
                    <td><strong>{MODULE_LABELS[module]}</strong><small><code>{module}</code></small></td>
                    {ACTIONS.map((action) => (
                      <td key={action}>
                        <input type="checkbox" checked={form.permissions[module][action]} onChange={() => flip(module, action)} aria-label={`${MODULE_LABELS[module]} ${action}`} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row-actions">
            <button className="btn" type="submit" disabled={busy}>{editing === "new" ? "Create role" : "Save role"}</button>
            <button className="btn btn--ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      ) : null}
      <section className="table-wrap">
        <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No roles yet." : ""} />
        {data?.length ? (
          <table>
            <thead><tr><th>Role</th><th>Modules</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {data.map((role) => (
                <tr key={role._id}>
                  <td><strong>{role.name}</strong><small>{role.description}</small></td>
                  <td>{summary(role.permissions)}</td>
                  <td>{day(role.createdAt)}</td>
                  <td>{isSuper ? <button className="text-btn" type="button" onClick={() => open(role)}>Edit</button> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </>
  );
}

const blankAdmin = { name: "", email: "", phone: "", password: "", rbacRoleId: "", department: "" };

function SubAdmins() {
  const { run } = useAuth();
  const list = useApi(() => api.listSubAdmins(), "sub-admins");
  const roles = useApi(() => api.listRoles(), "sub-admin-roles");
  const [form, setForm] = useState(blankAdmin);
  const [busy, setBusy] = useState(false);
  const roleId = form.rbacRoleId || roles.data?.[0]?._id || "";

  async function create(event) {
    event.preventDefault();
    const body = { name: form.name.trim(), email: form.email.trim(), password: form.password, rbacRoleId: roleId, department: form.department.trim() };
    if (form.phone.trim()) body.phone = form.phone.trim();
    setBusy(true);
    const result = await run(api.createSubAdmin(body));
    setBusy(false);
    if (result) {
      setForm(blankAdmin);
      list.reload();
    }
  }

  async function toggle(profile) {
    const user = profile.userId;
    if (user && (await run(api.setSubAdminStatus(user._id, !user.isActive)))) list.reload();
  }

  return (
    <div className="split">
      <section className="card">
        <h2>Sub-admins</h2>
        <Status loading={list.loading && !list.data} error={list.error} onRetry={list.reload} empty={list.data?.length === 0 ? "No sub-admins yet." : ""} />
        {list.data?.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Created by</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {list.data.map((profile) => (
                  <tr key={profile._id}>
                    <td><strong>{refName(profile.userId)}</strong><small>{profile.userId?.email}</small></td>
                    <td>{refName(profile.rbacRoleId)}</td>
                    <td>{profile.department}</td>
                    <td>{refName(profile.createdBy)}<small>{day(profile.createdAt)}</small></td>
                    <td><Pill status={profile.userId?.isActive}>{profile.userId?.isActive ? "Active" : "Blocked"}</Pill></td>
                    <td><button className="text-btn" type="button" onClick={() => toggle(profile)}>{profile.userId?.isActive ? "Block" : "Unblock"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      <form className="card form" onSubmit={create}>
        <h2>New sub-admin</h2>
        <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={120} required /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></Field>
        <Field label="Phone (optional)" hint="With country code, like +919876543210."><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} pattern="\+?[1-9]\d{9,14}" /></Field>
        <Field label="Password" hint="At least 8 characters, with an uppercase letter, a lowercase letter and a digit.">
          <input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength={8} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}" autoComplete="new-password" required />
        </Field>
        <Field label="Role">
          <Select value={roleId} onChange={(value) => setForm({ ...form, rbacRoleId: value })} options={(roles.data || []).map((role) => [role._id, role.name])} ariaLabel="Role" />
        </Field>
        <Field label="Department"><input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} minLength={2} maxLength={100} placeholder="Vendor Operations" required /></Field>
        <button className="btn" type="submit" disabled={busy || !roleId}>Create sub-admin</button>
      </form>
    </div>
  );
}
