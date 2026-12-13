import { useState } from "react";

const empty = { label: "Home", name: "", phone: "", line: "", city: "", state: "", pin: "" };

export default function AddressForm({ onSave, onCancel }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.line.trim() || !form.city.trim() || !form.state.trim()) {
      setError("Add name, address, city and state.");
      return;
    }
    if (!/^\d{10}$/.test(form.phone.trim())) {
      setError("Enter a 10-digit mobile number.");
      return;
    }
    if (!/^\d{6}$/.test(form.pin.trim())) {
      setError("Enter a 6-digit PIN code.");
      return;
    }
    onSave({
      label: form.label,
      name: form.name.trim(),
      phone: form.phone.trim(),
      line: form.line.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pin: form.pin.trim(),
    });
    setForm(empty);
    setError("");
  };

  return (
    <form className="form-grid" onSubmit={submit}>
      <label>
        Label
        <select value={form.label} onChange={update("label")}>
          <option>Home</option>
          <option>Work</option>
          <option>Other</option>
        </select>
      </label>
      <div className="form-grid__row">
        <label>
          Full name
          <input value={form.name} onChange={update("name")} autoComplete="name" />
        </label>
        <label>
          Mobile
          <input value={form.phone} onChange={update("phone")} inputMode="numeric" autoComplete="tel" />
        </label>
      </div>
      <label>
        Address
        <input value={form.line} onChange={update("line")} autoComplete="street-address" />
      </label>
      <div className="form-grid__row">
        <label>
          City
          <input value={form.city} onChange={update("city")} />
        </label>
        <label>
          State
          <input value={form.state} onChange={update("state")} />
        </label>
        <label>
          PIN
          <input value={form.pin} onChange={update("pin")} inputMode="numeric" />
        </label>
      </div>
      {error ? <p className="auth__error">{error}</p> : null}
      <div className="form-actions">
        <button className="btn" type="submit">
          Save address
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
