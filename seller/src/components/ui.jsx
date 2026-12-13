import { Link } from "react-router-dom";
import { statusLabel, statusTone } from "../utils";

export function Pill({ status, children }) {
  return <span className={`pill pill--${statusTone(status)}`}>{children || statusLabel[status] || status}</span>;
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function PageHead({ title, text, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Locked() {
  return (
    <section className="card locked">
      <h1>Catalog opens after approval</h1>
      <p>Submit KYC and wait for GadgetBaba to activate the account. Orders and products stay locked until then.</p>
      <Link className="btn" to="/kyc">Open KYC</Link>
    </section>
  );
}
