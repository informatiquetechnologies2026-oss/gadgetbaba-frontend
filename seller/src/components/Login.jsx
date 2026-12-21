import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useSeller } from "../context/Store";
import { Field } from "./ui";

const demos = [
  ["seller@gadgetbaba.test", "Baba Gadgets", "Approved seller"],
  ["pending@gadgetbaba.test", "Pixel Draft", "KYC not submitted"],
  ["rejected@gadgetbaba.test", "Wave Retail", "KYC rejected"],
];

const blank = { name: "", business: "", email: "", phone: "", city: "", password: "" };

export default function Login() {
  const { session, login } = useSeller();
  const navigate = useNavigate();
  const registerMode = useLocation().pathname === "/register";
  const [mode, setMode] = useState("password");

  useEffect(() => {
    if (session) navigate("/");
  }, [session, navigate]);

  if (session) return <Navigate to="/" replace />;

  return (
    <div className="login">
      <section className="login__hero">
        <div className="brand brand--light">
          <span className="mark">GB</span>
          <strong>GadgetBaba Seller</strong>
        </div>
        <div>
          <h1>Sell gadgets. Track every order.</h1>
          <p>Catalog, dispatch and KYC for approved GadgetBaba vendors. Demo only — nothing is sent to a server.</p>
        </div>
        <p className="login__note">KYC and new products are reviewed in the admin portal. The two demos do not share data.</p>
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
            <p className="lede">Demo accounts. Any password or 6-digit code works.</p>
            <div className="chips">
              {demos.map(([email, name, detail]) => (
                <button key={email} className="chip" type="button" onClick={() => login(email, "demo")}>
                  <strong>{name}</strong>
                  <span>{detail}</span>
                  <small>{email}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function PasswordLogin({ onForgot }) {
  const { login } = useSeller();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setError(login(identifier, password));
      }}
    >
      <Field label="Email or mobile"><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" /></Field>
      <Field label="Password"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></Field>
      {error ? <p className="error">{error}</p> : null}
      <button className="btn btn--block" type="submit">Login</button>
      <button className="text-btn" type="button" onClick={onForgot}>Forgot password?</button>
    </form>
  );
}

function OtpLogin() {
  const { startOtpLogin, finishOtpLogin } = useSeller();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!sent) {
      const problem = startOtpLogin(phone);
      setError(problem);
      if (!problem) setSent(true);
      return;
    }
    setError(finishOtpLogin(phone, otp));
  }

  return (
    <form onSubmit={submit}>
      <Field label="Mobile number"><input value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="tel" disabled={sent} placeholder="9810011122" /></Field>
      {sent ? (
        <>
          <p className="muted">We sent a 6-digit code to ••••••{phone.slice(-4)}. Demo: any 6 digits work.</p>
          <Field label="Code"><input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" /></Field>
        </>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      <button className="btn btn--block" type="submit">{sent ? "Verify and login" : "Send code"}</button>
      {sent ? <button className="text-btn" type="button" onClick={() => { setSent(false); setOtp(""); }}>Change number</button> : null}
    </form>
  );
}

function Forgot({ onDone }) {
  const { maskedPhone, resetPassword } = useSeller();
  const [identifier, setIdentifier] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [form, setForm] = useState({ otp: "", password: "", confirm: "" });
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!sentTo) {
      // The real API always answers 200 so accounts cannot be probed; the demo says where it went.
      const target = maskedPhone(identifier);
      if (!target) {
        setError("No seller account with that email or mobile.");
        return;
      }
      setError("");
      setSentTo(target);
      return;
    }
    const problem = resetPassword(identifier, form.otp, form.password, form.confirm);
    setError(problem);
    if (!problem) onDone();
  }

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <>
      <h2>Reset your password</h2>
      <form onSubmit={submit}>
        <Field label="Email or mobile"><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} disabled={Boolean(sentTo)} autoComplete="username" /></Field>
        {sentTo ? (
          <>
            <p className="muted">We sent a 6-digit code to {sentTo}. Demo: any 6 digits work.</p>
            <Field label="Code"><input value={form.otp} onChange={update("otp")} inputMode="numeric" autoComplete="one-time-code" maxLength={6} /></Field>
            <Field label="New password"><input type="password" value={form.password} onChange={update("password")} autoComplete="new-password" /></Field>
            <Field label="Type it again"><input type="password" value={form.confirm} onChange={update("confirm")} autoComplete="new-password" /></Field>
          </>
        ) : null}
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn--block" type="submit">{sentTo ? "Save new password" : "Send code"}</button>
      </form>
      <button className="text-btn" type="button" onClick={onDone}>Back to login</button>
    </>
  );
}

function Register() {
  const { checkRegistration, register } = useSeller();
  const [form, setForm] = useState(blank);
  const [step, setStep] = useState("details");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: key === "phone" ? event.target.value.replace(/\D/g, "").slice(0, 10) : event.target.value }));

  function submit(event) {
    event.preventDefault();
    if (step === "details") {
      const problem = checkRegistration(form);
      setError(problem);
      if (!problem) setStep("otp");
      return;
    }
    setError(register(form, otp));
  }

  return (
    <>
      <h2>Create a seller account</h2>
      <ol className="mini-steps">
        <li className={step === "details" ? "is-on" : "is-done"}>Shop details</li>
        <li className={step === "otp" ? "is-on" : ""}>Verify mobile</li>
        <li>KYC</li>
      </ol>
      <form onSubmit={submit}>
        {step === "details" ? (
          <>
            <Field label="Your name"><input value={form.name} onChange={update("name")} autoComplete="name" /></Field>
            <Field label="Business name"><input value={form.business} onChange={update("business")} /></Field>
            <Field label="City"><input value={form.city} onChange={update("city")} /></Field>
            <Field label="Email"><input value={form.email} onChange={update("email")} autoComplete="email" /></Field>
            <Field label="Mobile"><input value={form.phone} onChange={update("phone")} inputMode="numeric" autoComplete="tel" /></Field>
            <Field label="Password"><input type="password" value={form.password} onChange={update("password")} autoComplete="new-password" /></Field>
          </>
        ) : (
          <>
            <p className="muted">We sent a 6-digit code to ••••••{form.phone.slice(-4)}. Demo: any 6 digits work.</p>
            <Field label="Code"><input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus /></Field>
          </>
        )}
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn--block" type="submit">{step === "details" ? "Continue" : "Verify and create account"}</button>
        {step === "otp" ? <button className="text-btn" type="button" onClick={() => { setStep("details"); setOtp(""); setError(""); }}>Edit details</button> : null}
      </form>
      <p className="switch">Already selling? <Link to="/login">Login</Link></p>
    </>
  );
}
