import { useState } from "react";
import { api } from "../api/admin";
import { useAuth } from "../context/Auth";
import { useApi, useFilters } from "../hooks/useApi";
import { day, inr, label } from "../utils";
import { Field, Guard, PageHead, Pager, Pill, SearchBox, Select, Status } from "../components/ui";

const ROLE_TYPES = ["customer", "vendor", "affiliate", "super_admin", "sub_admin"];

export default function Users() {
  return (
    <Guard module="users">
      <UserList />
    </Guard>
  );
}

function UserList() {
  const { can, run } = useAuth();
  const [filters, set] = useFilters({ roleType: "", isActive: "", search: "" });
  const { data, meta, loading, error, reload } = useApi(() => api.listUsers(filters), JSON.stringify(filters));
  const canUpdate = can("users", "update");
  const [creating, setCreating] = useState(false);
  const showSpend = !filters.roleType || filters.roleType === "customer";

  async function toggle(user) {
    if (await run(api.setUserStatus(user._id, !user.isActive))) reload();
  }

  return (
    <>
      <PageHead title="Users" text="Every account on the platform. Search matches name, email and phone.">
        {can("users", "create") && !creating ? <button className="btn" type="button" onClick={() => setCreating(true)}>Create login</button> : null}
      </PageHead>
      {creating ? <CreateUserForm onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} /> : null}
      <div className="toolbar">
        <SearchBox value={filters.search} onSearch={(value) => set("search", value)} placeholder="Search name, email or phone" />
        <Select value={filters.roleType} onChange={(value) => set("roleType", value)} options={ROLE_TYPES} all="All roles" ariaLabel="Role" />
        <Select value={filters.isActive} onChange={(value) => set("isActive", value)} options={[["true", "Active"], ["false", "Blocked"]]} all="Any status" ariaLabel="Status" />
      </div>
      <Status loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0 ? "No users match these filters." : ""} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th>{showSpend ? <th>Orders</th> : null}<th>Joined</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.map((user) => (
                <tr key={user._id}>
                  <td><strong>{user.name}</strong></td>
                  <td>{user.email || "—"}</td>
                  <td>{user.phone || "—"}</td>
                  <td>{label(user.roleType)}</td>
                  {showSpend ? <td>{user.roleType === "customer" ? <>{user.orderCount ?? 0}<small>{inr(user.totalSpent)} spent</small></> : "—"}</td> : null}
                  <td>{day(user.createdAt)}</td>
                  <td><Pill status={user.isActive}>{user.isActive ? "Active" : "Blocked"}</Pill></td>
                  <td>
                    {canUpdate && user.roleType !== "super_admin" ? (
                      <button className="text-btn" type="button" onClick={() => toggle(user)}>{user.isActive ? "Block" : "Unblock"}</button>
                    ) : null}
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

const blankUser = { roleType: "customer", name: "", email: "", phone: "", password: "", storeName: "", businessName: "" };

// POST /admin/users: a customer or vendor login. A vendor login also creates the vendor
// profile, recorded as onboarded by the signed-in admin.
function CreateUserForm({ onClose, onDone }) {
  const { run } = useAuth();
  const [form, setForm] = useState(blankUser);
  const [busy, setBusy] = useState(false);
  const field = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }) });
  const isVendor = form.roleType === "vendor";

  async function submit(event) {
    event.preventDefault();
    const body = { roleType: form.roleType, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() };
    // v1.2.0: a vendor without a password gets a welcome email to set one.
    if (form.password || !isVendor) body.password = form.password;
    if (isVendor) {
      body.storeName = form.storeName.trim();
      if (form.businessName.trim()) body.businessName = form.businessName.trim();
    }
    setBusy(true);
    const result = await run(api.createUser(body));
    setBusy(false);
    if (result) {
      setForm(blankUser);
      onDone();
    }
  }

  return (
    <form className="card form editor" onSubmit={submit}>
      <div className="section-head">
        <h2>New {isVendor ? "vendor" : "customer"} login</h2>
        <button className="text-btn text-btn--muted" type="button" onClick={onClose}>Close</button>
      </div>
      <div className="form-grid">
        <Field label="Account type"><Select value={form.roleType} onChange={(value) => setForm({ ...form, roleType: value })} options={[["customer", "Customer"], ["vendor", "Vendor"]]} ariaLabel="Account type" /></Field>
        <Field label="Full name"><input {...field("name")} minLength={2} maxLength={120} required /></Field>
        <Field label="Email"><input type="email" {...field("email")} required /></Field>
        <Field label="Phone" hint="With country code, like +919876543210."><input {...field("phone")} pattern="\+?[1-9]\d{9,14}" required /></Field>
        <Field label={isVendor ? "Password (optional)" : "Password"} hint={isVendor ? "Leave empty and the seller gets an email to set their own password." : "8+ characters with upper case, lower case and a digit."}><input type="password" {...field("password")} minLength={8} autoComplete="new-password" required={!isVendor} /></Field>
        {isVendor ? (
          <>
            <Field label="Store name"><input {...field("storeName")} minLength={3} maxLength={150} required /></Field>
            <Field label="Business name" hint="Optional. Defaults to the store name."><input {...field("businessName")} minLength={3} maxLength={200} /></Field>
          </>
        ) : null}
      </div>
      <div className="row-actions">
        <button className="btn" type="submit" disabled={busy}>Create {isVendor ? "vendor" : "customer"}</button>
        <button className="btn btn--ghost" type="button" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
