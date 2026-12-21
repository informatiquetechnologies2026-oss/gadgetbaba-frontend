import { useState } from "react";
import { Navigate } from "react-router-dom";
import { USE_MOCK } from "../api/config";
import { resetMock } from "../api/mock/db";
import { useAuth } from "../context/Auth";
import { Field } from "./ui";

const DEMO_ACCOUNTS = [
  ["super@gadgetbaba.test", "Super Admin", "Aarav Mehta"],
  ["accounts@gadgetbaba.test", "Account Manager", "Meera Iyer"],
  ["onboard@gadgetbaba.test", "Onboarding Executive", "Neha Sharma"],
  ["kyc@gadgetbaba.test", "KYC Manager", "Imran Ali"],
  ["orders@gadgetbaba.test", "Order Manager", "Pooja Nair"],
  ["revenue@gadgetbaba.test", "Revenue Manager", "Rahul Desai"],
  ["products@gadgetbaba.test", "Product Manager", "Sana Qureshi"],
];

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  async function signIn(nextEmail, nextPassword) {
    setBusy(true);
    setError("");
    try {
      await login(nextEmail, nextPassword);
    } catch (problem) {
      setError(problem.message);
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
          <h1>One desk. Every role.</h1>
          <p>The menu follows the permissions on your role.</p>
        </div>
        <p className="login__note">
          {USE_MOCK ? "Demo mode: no backend is connected, so data comes from a mock API in this browser." : "Signed in through the GadgetBaba API."}
        </p>
      </section>
      <section className="login__panel">
        <h2>Admin login</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            signIn(email, password);
          }}
        >
          <Field label="Email or phone"><input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required /></Field>
          <Field label="Password"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></Field>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn--block" type="submit" disabled={busy}>{busy ? "Signing in…" : "Login"}</button>
        </form>
        {USE_MOCK ? (
          <>
            <p className="lede">Demo accounts. Any password works in demo mode.</p>
            <div className="chips">
              {DEMO_ACCOUNTS.map(([accountEmail, title, name]) => (
                <button key={accountEmail} className="chip" type="button" disabled={busy} onClick={() => signIn(accountEmail, "demo")}>
                  <strong>{title}</strong>
                  <span>{name}</span>
                  <small>{accountEmail}</small>
                </button>
              ))}
            </div>
            <button
              className="text-btn"
              type="button"
              onClick={() => {
                resetMock();
                setError("");
              }}
            >
              Reset demo data
            </button>
          </>
        ) : null}
      </section>
    </div>
  );
}
