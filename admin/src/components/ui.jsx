import { statusLabel, statusTone } from "../utils";
import { useAdmin } from "../context/Store";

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

export function Guard({ module, children }) {
  const { can } = useAdmin();
  if (can(module)) return children;
  return (
    <section className="card locked">
      <h1>Outside this role</h1>
      <p>This section is not on your menu. A Super Admin can grant it from Team.</p>
    </section>
  );
}
