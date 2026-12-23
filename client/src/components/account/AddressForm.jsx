import { useState } from "react";
import { localPhone, toPhone } from "../../utils/shop";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

const empty = { label: "home", fullName: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", pincode: "", isDefault: false };

// Fields of POST/PUT /me/addresses. onSave gets the request body and returns true when saved.
export default function AddressForm({ initial, onSave, onCancel, defaultName = "", defaultPhone = "" }) {
  const [form, setForm] = useState(() =>
    initial ? { ...empty, ...initial, phone: localPhone(initial.phone) } : { ...empty, fullName: defaultName, phone: localPhone(defaultPhone) }
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: key === "pincode" ? value.replace(/\D/g, "").slice(0, 6) : key === "phone" ? value.replace(/\D/g, "").slice(0, 10) : value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.fullName.trim().length < 2 || form.line1.trim().length < 3 || form.city.trim().length < 2 || !form.state) {
      setError("Add the name, address, city and state.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(form.phone)) {
      setError("Enter a 10-digit mobile number.");
      return;
    }
    if (!/^\d{6}$/.test(form.pincode)) {
      setError("Enter a 6-digit PIN code.");
      return;
    }
    setError("");
    setBusy(true);
    const saved = await onSave({
      label: form.label, fullName: form.fullName.trim(), phone: toPhone(form.phone), line1: form.line1.trim(), line2: form.line2.trim(), landmark: form.landmark.trim(),
      city: form.city.trim(), state: form.state, pincode: form.pincode, country: "India", isDefault: form.isDefault,
    });
    setBusy(false);
    if (saved && !initial) setForm({ ...empty, fullName: defaultName, phone: localPhone(defaultPhone) });
  };

  return (
    <form className="form-grid" onSubmit={submit}>
      <div className="form-grid__row">
        <label>
          Full name
          <input value={form.fullName} onChange={update("fullName")} autoComplete="name" />
        </label>
        <label>
          Mobile
          <input value={form.phone} onChange={update("phone")} inputMode="numeric" autoComplete="tel-national" placeholder="10 digits" />
        </label>
      </div>
      <label>
        House, building, street
        <input value={form.line1} onChange={update("line1")} autoComplete="address-line1" />
      </label>
      <div className="form-grid__row">
        <label>
          Area (optional)
          <input value={form.line2} onChange={update("line2")} autoComplete="address-line2" />
        </label>
        <label>
          Landmark (optional)
          <input value={form.landmark} onChange={update("landmark")} />
        </label>
      </div>
      <div className="form-grid__row">
        <label>
          City
          <input value={form.city} onChange={update("city")} autoComplete="address-level2" />
        </label>
        <label>
          State
          <select value={form.state} onChange={update("state")}>
            <option value="">Choose</option>
            {STATES.map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
        </label>
        <label>
          PIN code
          <input value={form.pincode} onChange={update("pincode")} inputMode="numeric" autoComplete="postal-code" />
        </label>
      </div>
      <div className="form-grid__row">
        <label>
          Save as
          <select value={form.label} onChange={update("label")}>
            <option value="home">Home</option>
            <option value="work">Work</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={form.isDefault} onChange={update("isDefault")} />
          Use as my default address
        </label>
      </div>
      {error ? <p className="auth__error">{error}</p> : null}
      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save address"}
        </button>
        {onCancel ? (
          <button className="btn btn--line" type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function addressText(address) {
  return [address.line1, address.line2, address.landmark, address.city, `${address.state} ${address.pincode}`].filter(Boolean).join(", ");
}
