import { useState } from "react";
import { useAdmin } from "../context/Store";
import { inr } from "../utils";
import { Guard, PageHead, Pill } from "../components/ui";

export function Customers() {
  const { state, setCustomerActive } = useAdmin();
  const [query, setQuery] = useState("");
  const rows = state.customers.filter((item) => `${item.name} ${item.phone} ${item.city}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Guard module="customers">
      <PageHead title="Customers" text="Account status and basic profile. Orders stay with the order team." />
      <div className="toolbar"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customers" aria-label="Search customers" /></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>City</th><th>Orders</th><th>Spent</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.phone}</td>
                <td>{item.city}</td>
                <td>{item.orders}</td>
                <td>{inr(item.spent)}</td>
                <td><Pill status={item.active ? "active" : "inactive"} /></td>
                <td><button className="text-btn" type="button" onClick={() => setCustomerActive(item.id, !item.active)}>{item.active ? "Deactivate" : "Activate"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}

export function Vendors() {
  const { state, setVendorAccount } = useAdmin();
  const [query, setQuery] = useState("");
  const canToggle = state.session.roleId === "super" || state.session.roleId === "accounts";
  const mine = state.session.roleId === "onboarding" ? state.session.name : "";
  const rows = state.vendors.filter((item) => {
    const matches = `${item.business} ${item.owner} ${item.city}`.toLowerCase().includes(query.trim().toLowerCase());
    return matches && (!mine || item.executive === mine);
  });

  return (
    <Guard module="vendors">
      <PageHead title="Vendors" text={mine ? `Vendors assigned to ${mine}.` : "Shops, account status and who onboarded them."} />
      <div className="toolbar"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search vendors" aria-label="Search vendors" /></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Business</th><th>Owner</th><th>City</th><th>Executive</th><th>KYC</th><th>Account</th><th></th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan="7">No vendors in this view.</td></tr> : rows.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.business}</strong><small>{item.phone}</small></td>
                <td>{item.owner}</td>
                <td>{item.city}</td>
                <td>{item.executive}</td>
                <td><Pill status={item.kyc} /></td>
                <td><Pill status={item.account} /></td>
                <td>{canToggle ? <button className="text-btn" type="button" onClick={() => setVendorAccount(item.id, item.account === "active" ? "inactive" : "active")}>{item.account === "active" ? "Deactivate" : "Activate"}</button> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
