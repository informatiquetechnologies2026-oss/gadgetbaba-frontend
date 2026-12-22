import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/vendor";
import { toPhone } from "../api/client";
import { USE_MOCK } from "../api/config";
import { resetMock } from "../api/mock/db";
import { useAuth } from "../context/Auth";
import { Field } from "./ui";

const demos = [
  ["seller@gadgetbaba.test", "Baba Gadgets", "Approved seller"],
  ["pending@gadgetbaba.test", "Pixel Draft", "KYC not submitted"],
  ["correction@gadgetbaba.test", "Metro Audio", "KYC correction needed"],
  ["rejected@gadgetbaba.test", "Wave Retail", "KYC rejected"],
];

const PASSWORD_HINT = "8+ characters with an upper case letter, a lower case letter and a digit.";
const digitsOnly = (value, max) => value.replace(/\D/g, "").slice(0, max);

export default function Login() {
  const { user } = useAuth();
  const registerMode = useLocation().pathname === "/register";
  const [mode, setMode] = useState("password");
  if (user) return <Navigate to="/" replace />;

  return (
    <div className="login">
      <section className="login__hero">
        <div className="brand brand--light">
          <span className="mark">GB</span>
          <strong>GadgetBaba Seller</strong>
        </div>
        <div>
          <h1>Sell gadgets. Track every order.</h1>
          <p>Catalog, dispatch and KYC for GadgetBaba sellers.</p>
        </div>
        <p className="login__note">
          {USE_MOCK ? "Demo mode: no backend is connected, so data comes from a mock API in this browser." : "Connected to the GadgetBaba API."}
        </p>
      </section>
      <section className="login__panel">
        {registerMode ? <Register /> : mode === "forgot" ? <Forgot onDone={() => setMode("password")} /> : (
          <>
            <h2>Seller login</h2>
            <div className="tabs" role="tablist">
              <button type="button" role="tab" aria-selected={mode === "password"} className={mode === "password" ? "is-on" : ""} onClick={() => setMode("password")}>Password</button>
              <button type="button" role="tab" aria-selected={mode === "otp"} className={mode === "otp" ? "is-on" : ""} onClick={() => setMode("otp")}>Mobile OTP</button>
            </div>
            {mode === "otp" ? <OtpLogin /> : <PasswordLogin onForgot={() => setMode("forgot")} />}
            <p className="switch">New shop? <Link to="/register">Register</Link></p>
            {USE_MOCK ? <DemoAccounts /> : null}
          </>
        )}
      </section>
    </div>
  );
}

function useBusy() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function attempt(work) {
    setBusy(true);
    setError("");
    try {
      return await work();
    } catch (problem) {
      setError(problem.message || "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, attempt };
}

function DemoAccounts() {
  const { signIn } = useAuth();
  const { error, attempt } = useBusy();
  return (
    <>
      <p className="lede">Demo accounts. Any password works. Any 6-digit code works, except 000000.</p>
      {error ? <p className="error">{error}</p> : null}
      <div className="chips">
        {demos.map(([email, name, detail]) => (
          <button key={email} className="chip" type="button" onClick={() => attempt(async () => signIn((await api.login({ email, password: "demo" })).data))}>
            <strong>{name}</strong>
            <span>{detail}</span>
            <small>{email}</small>
          </button>
        ))}
      </div>
      <button className="text-btn" type="button" onClick={() => { resetMock(); window.location.reload(); }}>Reset demo data</button>
    </>
  );
}

function PasswordLogin({ onForgot }) {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, attempt } = useBusy();

  function submit(event) {
    event.preventDefault();
    const value = identifier.trim();
    const body = value.includes("@") ? { email: value, password } : { identifier: toPhone(value), password };
    attempt(async () => signIn((await api.login(body)).data));
  }

  return (
    <form onSubmit={submit}>
      <Field label="Email or mobile"><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" required /></Field>
      <Field label="Password"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></Field>
      {error ? <p className="error">{error}</p> : null}
      <button className="btn btn--block" type="submit" disabled={busy}>{busy ? "Signing in…" : "Login"}</button>
      <button className="text-btn" type="button" onClick={onForgot}>Forgot password?</button>
    </form>
  );
}

function OtpLogin() {
  const { signIn } = useAuth();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, setError, attempt } = useBusy();

  function submit(event) {
    event.preventDefault();
    if (phone.length !== 10) {
      setError("Enter the 10-digit mobile number on your seller account.");
      return;
    }
    if (!sent) {
      attempt(async () => {
        await api.sendOtp({ phone: toPhone(phone), purpose: "login" });
        setSent(true);
      });
      return;
    }
    attempt(async () => signIn((await api.verifyOtp({ phone: toPhone(phone), otp, purpose: "login" })).data));
  }

  return (
    <form onSubmit={submit}>
      <Field label="Mobile number"><input value={phone} onChange={(event) => setPhone(digitsOnly(event.target.value, 10))} inputMode="numeric" autoComplete="tel" disabled={sent} placeholder="9810011122" /></Field>
      {sent ? (
        <>
          <p className="muted">We sent a 6-digit code to ••••••{phone.slice(-4)}. It works for 5 minutes.</p>
          <Field label="Code"><input value={otp} onChange={(event) => setOtp(digitsOnly(event.target.value, 6))} inputMode="numeric" autoComplete="one-time-code" /></Field>
        </>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      <button className="btn btn--block" type="submit" disabled={busy || (sent && otp.length !== 6)}>{busy ? "Please wait…" : sent ? "Verify and login" : "Send code"}</button>
      {sent ? <button className="text-btn" type="button" onClick={() => { setSent(false); setOtp(""); }}>Change number</button> : null}
    </form>
  );
}

// POST /auth/forgot-password, then /auth/reset-password with { identifier, otp, newPassword }.
function Forgot({ onDone }) {
  const [identifier, setIdentifier] = useState("");
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ otp: "", password: "", confirm: "" });
  const [done, setDone] = useState("");
  const { busy, error, setError, attempt } = useBusy();
  const value = identifier.trim().includes("@") ? identifier.trim() : toPhone(identifier);

  function submit(event) {
    event.preventDefault();
    if (!sent) {
      attempt(async () => {
        await api.forgotPassword(value);
        setSent(true);
      });
      return;
    }
    if (form.password !== form.confirm) {
      setError("The two passwords do not match.");
      return;
    }
    attempt(async () => {
      const result = await api.resetPassword({ identifier: value, otp: form.otp, newPassword: form.password });
      setDone(result.message || "Password updated.");
    });
  }

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: key === "otp" ? digitsOnly(event.target.value, 6) : event.target.value }));

  return (
    <>
      <h2>Reset your password</h2>
      {done ? <p className="lede">{done}</p> : (
        <form onSubmit={submit}>
          <Field label="Email or mobile"><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} disabled={sent} autoComplete="username" required /></Field>
          {sent ? (
            <>
              <p className="muted">If that account exists, we sent it a 6-digit code.</p>
              <Field label="Code"><input value={form.otp} onChange={update("otp")} inputMode="numeric" autoComplete="one-time-code" required /></Field>
              <Field label="New password" hint={PASSWORD_HINT}><input type="password" value={form.password} onChange={update("password")} autoComplete="new-password" required /></Field>
              <Field label="Type it again"><input type="password" value={form.confirm} onChange={update("confirm")} autoComplete="new-password" required /></Field>
            </>
          ) : null}
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn--block" type="submit" disabled={busy}>{busy ? "Please wait…" : sent ? "Save new password" : "Send code"}</button>
        </form>
      )}
      <button className="text-btn" type="button" onClick={onDone}>Back to login</button>
    </>
  );
}

// POST /auth/vendor/register. The mobile number is verified on the dashboard afterwards.
function Register() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", storeName: "", businessName: "", email: "", phone: "", password: "" });
  const { busy, error, setError, attempt } = useBusy();
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: key === "phone" ? digitsOnly(event.target.value, 10) : event.target.value }));

  function submit(event) {
    event.preventDefault();
    if (form.phone.length !== 10) {
      setError("Enter a 10-digit mobile number.");
      return;
    }
    attempt(async () => {
      const { data } = await api.register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: toPhone(form.phone),
        password: form.password,
        storeName: form.storeName.trim(),
        ...(form.businessName.trim() ? { businessName: form.businessName.trim() } : {}),
      });
      if (data.accessToken || data.tokens) signIn(data);
      navigate(data.accessToken || data.tokens ? "/" : "/login");
    });
  }

  return (
    <>
      <h2>Create a seller account</h2>
      <ol className="mini-steps">
        <li className="is-on">Shop details</li>
        <li>Verify mobile</li>
        <li>KYC</li>
      </ol>
      <form onSubmit={submit}>
        <Field label="Your name"><input value={form.name} onChange={update("name")} autoComplete="name" required minLength={2} /></Field>
        <Field label="Store name" hint="Shown to customers."><input value={form.storeName} onChange={update("storeName")} required minLength={3} /></Field>
        <Field label="Registered business name" hint="As on your GST certificate. Leave empty to use the store name."><input value={form.businessName} onChange={update("businessName")} /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={update("email")} autoComplete="email" required /></Field>
        <Field label="Mobile"><input value={form.phone} onChange={update("phone")} inputMode="numeric" autoComplete="tel" required /></Field>
        <Field label="Password" hint={PASSWORD_HINT}><input type="password" value={form.password} onChange={update("password")} autoComplete="new-password" required minLength={8} /></Field>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn--block" type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <p className="switch">Already selling? <Link to="/login">Login</Link></p>
    </>
  );
}
