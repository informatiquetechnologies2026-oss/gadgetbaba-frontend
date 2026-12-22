import { Link } from "react-router-dom";
import { label, tone } from "../utils";

export function Pill({ status, children }) {
  return <span className={`pill pill--${tone(status)}`}>{children || label(status)}</span>;
}

export function Field({ label: text, hint, children }) {
  return (
    <label className="field">
      <span>{text}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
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

export function Status({ loading, error, onRetry, empty }) {
  if (loading) return <p className="muted">Loading…</p>;
  if (error) {
    return (
      <p className="error">
        {error} {onRetry ? <button className="text-btn" type="button" onClick={onRetry}>Try again</button> : null}
      </p>
    );
  }
  if (empty) return <p className="muted">{empty}</p>;
  return null;
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return meta ? <p className="pager muted">{meta.total} results</p> : null;
  return (
    <div className="pager">
      <button className="btn btn--ghost" type="button" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
      <span>Page {meta.page} of {meta.totalPages} · {meta.total} results</span>
      <button className="btn btn--ghost" type="button" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </div>
  );
}

// Shown on product and order screens until KYC is approved and the store is active.
export function Locked({ vendor }) {
  const why = vendor?.kycStatus === "approved" ? "GadgetBaba has paused your store. Contact your account executive." : "Submit KYC and wait for GadgetBaba to approve it. Products and orders unlock after that.";
  return (
    <section className="card locked">
      <h1>Your store is not active yet</h1>
      <p>{why}</p>
      <Link className="btn" to="/kyc">Open KYC</Link>
    </section>
  );
}
