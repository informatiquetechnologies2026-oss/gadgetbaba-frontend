import { useState } from "react";
import { useAuth } from "../context/Auth";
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

// Shows children only when the signed-in admin has the permission.
// `module`/`action` follow the spec's RBAC keys; `superOnly` matches super_admin-only endpoints.
export function Guard({ module, action = "read", superOnly = false, allow, children }) {
  const { can, isSuper } = useAuth();
  const allowed = allow ?? (superOnly ? isSuper : can(module, action));
  if (allowed) return children;
  return (
    <section className="card locked">
      <h1>Not in your role</h1>
      <p className="muted">
        This needs {superOnly ? "a super admin" : <code>{`${module}.${action}`}</code>}. A super admin can grant it under Roles.
      </p>
    </section>
  );
}

export function Status({ loading, error, onRetry, empty }) {
  if (loading) return <p className="muted state">Loading…</p>;
  if (error) {
    return (
      <p className="error state">
        {error} {onRetry ? <button className="text-btn" type="button" onClick={onRetry}>Retry</button> : null}
      </p>
    );
  }
  if (empty) return <p className="muted state">{empty}</p>;
  return null;
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return meta ? <p className="muted pager">{meta.total} result{meta.total === 1 ? "" : "s"}</p> : null;
  return (
    <div className="pager">
      <button className="btn btn--ghost" type="button" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
      <span className="muted">Page {meta.page} of {meta.totalPages} · {meta.total} results</span>
      <button className="btn btn--ghost" type="button" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </div>
  );
}

// Search box that only updates the filter on submit, so each keystroke is not a request.
export function SearchBox({ value, onSearch, placeholder }) {
  const [draft, setDraft] = useState(value || "");
  return (
    <form
      className="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(draft.trim());
      }}
    >
      <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button className="btn btn--ghost" type="submit">Search</button>
    </form>
  );
}

export function Select({ value, onChange, options, all, ariaLabel }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} aria-label={ariaLabel}>
      {all ? <option value="">{all}</option> : null}
      {options.map((option) => {
        const [optionValue, text] = Array.isArray(option) ? option : [option, label(option)];
        return <option key={optionValue} value={optionValue}>{text}</option>;
      })}
    </select>
  );
}

export function Toggle({ checked, onChange, children, disabled }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} />
      {children}
    </label>
  );
}
