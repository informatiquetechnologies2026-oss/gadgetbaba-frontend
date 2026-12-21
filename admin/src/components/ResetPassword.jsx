import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/admin";
import { Field } from "./ui";

// Opened from the reset email: /reset-password?token=…  (POST /auth/reset-password)
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.resetPassword({ resetToken: token, newPassword: password });
      setDone(result.message || "Password updated.");
    } catch (problem) {
      setError(problem.errors?.[0]?.message || problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <section className="login__hero">
        <div className="brand brand--light">
          <span className="mark">GB</span>
          <strong>GadgetBaba Admin</strong>
        </div>
        <div>
          <h1>Choose a new password.</h1>
          <p>At least 8 characters, with an uppercase letter, a lowercase letter and a digit.</p>
        </div>
      </section>
      <section className="login__panel">
        <h2>New password</h2>
        {!token ? <p className="error">This link has no reset token. Ask for a new link from the login page.</p> : done ? (
          <p className="lede">{done}</p>
        ) : (
          <form onSubmit={submit}>
            <Field label="New password"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required /></Field>
            <Field label="Type it again"><input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" required /></Field>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn btn--block" type="submit" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
          </form>
        )}
        <Link className="text-btn" to="/login">Back to login</Link>
      </section>
    </div>
  );
}
