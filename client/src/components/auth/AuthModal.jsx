import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/shop";
import { USE_MOCK } from "../../api/config";
import { resetMock } from "../../api/mock/db";
import { useStore } from "../../context/StoreContext";
import { PASSWORD_HINT, isEmail, localPhone, strongPassword, toPhone } from "../../utils/shop";
import Icon from "../ui/Icons";

const codeOk = (value) => /^\d{6}$/.test(value.trim());
const phoneOk = (value) => /^[6-9]\d{9}$/.test(localPhone(value));

// Shared busy/error state for one form.
function useForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = async (work) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (problem) {
      setError(problem.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, attempt };
}

// 30-second wait between codes, matching the API's resend cooldown.
function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!left) return undefined;
    const timer = window.setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  return [left, () => setLeft(30)];
}

export default function AuthModal() {
  const navigate = useNavigate();
  const { authOpen, authMode, setAuthMode, openAuth, closeAuth, signIn, user, logout, notify } = useStore();
  const [step, setStep] = useState("main");

  useEffect(() => {
    if (!authOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closeAuth();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [authOpen, closeAuth]);

  useEffect(() => {
    if (authOpen) setStep(authMode === "verify-email" ? "verify-email" : "main");
  }, [authOpen, authMode]);

  if (!authOpen) return null;

  // After login or sign-up: move the guest cart over and go where the customer was heading.
  const finish = async (data, { verify = false, message } = {}) => {
    const dest = await signIn(data);
    notify(message || `Welcome, ${data.user?.name || "back"}`);
    if (verify) {
      openAuth("verify-email", dest);
      return;
    }
    if (dest) navigate(dest);
  };

  return (
    <div className="modal" role="presentation" onClick={closeAuth}>
      <div className="modal__card" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(event) => event.stopPropagation()}>
        <button className="modal__close" type="button" aria-label="Close" onClick={closeAuth}>
          <Icon name="close" />
        </button>

        {step === "verify-email" && user ? (
          <VerifyEmail email={user.email} onDone={closeAuth} />
        ) : step === "forgot" ? (
          <ForgotPassword onBack={() => setStep("main")} />
        ) : user ? (
          <div className="auth__done">
            <h2 id="auth-title">You're signed in</h2>
            <p>
              Welcome back, <strong>{user.name}</strong>
            </p>
            <button className="btn btn--block" type="button" onClick={() => { closeAuth(); navigate("/account"); }}>
              My Account
            </button>
            <button className="btn btn--line btn--block" type="button" onClick={() => { logout(); closeAuth(); }}>
              Logout
            </button>
          </div>
        ) : (
          <>
            <h2 id="auth-title">{authMode === "signup" ? "Create your account" : "Welcome Back!"}</h2>
            <p className="modal__lead">{authMode === "signup" ? "Sign up with your mobile number. We send a 6-digit code." : "Login to your GadgetBaba account"}</p>
            <div className="auth__tabs" role="tablist">
              <button type="button" role="tab" aria-selected={authMode !== "signup"} className={authMode !== "signup" ? "is-active" : ""} onClick={() => setAuthMode("login")}>
                Login
              </button>
              <button type="button" role="tab" aria-selected={authMode === "signup"} className={authMode === "signup" ? "is-active" : ""} onClick={() => setAuthMode("signup")}>
                Sign Up
              </button>
            </div>
            {authMode === "signup" ? <SignUp finish={finish} /> : <Login finish={finish} onForgot={() => setStep("forgot")} />}
            {USE_MOCK ? <DemoHint finish={finish} /> : null}
            <p className="auth__switch">
              {authMode === "signup" ? "Already have an account? " : "New to GadgetBaba? "}
              <button type="button" onClick={() => setAuthMode(authMode === "signup" ? "login" : "signup")}>
                {authMode === "signup" ? "Login" : "Create an Account"}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

// POST /auth/login, or /auth/otp/send + /auth/otp/verify with purpose login.
function Login({ finish, onForgot }) {
  const [useOtp, setUseOtp] = useState(false);
  const [form, setForm] = useState({ identifier: "", password: "", phone: "", otp: "", showPassword: false });
  const [sent, setSent] = useState(false);
  const [left, startCooldown] = useCooldown();
  const { busy, error, setError, attempt } = useForm();
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const sendCode = () =>
    attempt(async () => {
      if (!phoneOk(form.phone)) throw new Error("Enter your 10-digit mobile number.");
      await api.sendOtp({ phone: toPhone(form.phone), purpose: "login" });
      setSent(true);
      startCooldown();
    });

  const submit = (event) => {
    event.preventDefault();
    if (useOtp) {
      if (!sent) return sendCode();
      return attempt(async () => {
        if (!codeOk(form.otp)) throw new Error("Enter the 6-digit code from the SMS.");
        const { data } = await api.verifyOtp({ phone: toPhone(form.phone), otp: form.otp.trim(), purpose: "login" });
        await finish(data);
      });
    }
    return attempt(async () => {
      if (!form.identifier.trim() || !form.password) throw new Error("Enter your email or mobile number and password.");
      const identifier = form.identifier.includes("@") ? form.identifier.trim() : toPhone(form.identifier);
      const { data } = await api.login(identifier, form.password);
      await finish(data);
    });
  };

  return (
    <>
      <form onSubmit={submit}>
        {useOtp ? (
          <>
            <label className="field">
              <Icon name="phone" />
              <input value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} placeholder="10-digit mobile number" inputMode="numeric" autoComplete="tel-national" disabled={sent} aria-label="Mobile number" />
            </label>
            {sent ? (
              <label className="field">
                <Icon name="lock" />
                <input value={form.otp} onChange={(event) => setForm((current) => ({ ...current, otp: event.target.value.replace(/\D/g, "").slice(0, 6) }))} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" aria-label="Code" autoFocus />
              </label>
            ) : null}
          </>
        ) : (
          <>
            <label className="field">
              <Icon name="mail" />
              <input value={form.identifier} onChange={update("identifier")} placeholder="Email or mobile number" autoComplete="username" aria-label="Email or mobile number" />
            </label>
            <label className="field">
              <Icon name="lock" />
              <input value={form.password} onChange={update("password")} type={form.showPassword ? "text" : "password"} placeholder="Password" autoComplete="current-password" aria-label="Password" />
              <button className="field__eye" type="button" aria-label={form.showPassword ? "Hide password" : "Show password"} onClick={() => setForm((current) => ({ ...current, showPassword: !current.showPassword }))}>
                <Icon name={form.showPassword ? "eye-off" : "eye"} />
              </button>
            </label>
          </>
        )}
        {error ? <p className="auth__error">{error}</p> : null}
        {useOtp ? (
          sent ? (
            <div className="auth__row">
              <button className="text-link" type="button" onClick={sendCode} disabled={left > 0 || busy}>
                {left ? `Resend in ${left}s` : "Resend code"}
              </button>
              <button className="text-link" type="button" onClick={() => { setSent(false); setForm((current) => ({ ...current, otp: "" })); }}>
                Change number
              </button>
            </div>
          ) : null
        ) : (
          <div className="auth__row">
            <span />
            <button className="text-link" type="button" onClick={onForgot}>
              Forgot Password?
            </button>
          </div>
        )}
        <button className="btn btn--block auth__submit" type="submit" disabled={busy}>
          {useOtp ? (sent ? "Verify and log in" : "Send code") : "Login"}
          <Icon name="arrow" />
        </button>
      </form>
      <button className="auth__switch auth__switch--btn" type="button" onClick={() => { setUseOtp((value) => !value); setSent(false); setError(""); }}>
        {useOtp ? "Use password instead" : "Log in with a code instead"}
      </button>
    </>
  );
}

// POST /auth/otp/send + /auth/otp/verify with purpose register (name, optional email).
function SignUp({ finish }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", otp: "" });
  const [sent, setSent] = useState(false);
  const [left, startCooldown] = useCooldown();
  const { busy, error, attempt } = useForm();
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: key === "phone" ? event.target.value.replace(/\D/g, "").slice(0, 10) : key === "otp" ? event.target.value.replace(/\D/g, "").slice(0, 6) : event.target.value }));

  const sendCode = () =>
    attempt(async () => {
      if (form.name.trim().length < 2) throw new Error("Enter your full name.");
      if (!phoneOk(form.phone)) throw new Error("Enter a 10-digit mobile number.");
      if (form.email.trim() && !isEmail(form.email)) throw new Error("Enter a valid email or leave it empty.");
      await api.sendOtp({ phone: toPhone(form.phone), purpose: "register" });
      setSent(true);
      startCooldown();
    });

  const submit = (event) => {
    event.preventDefault();
    if (!sent) return sendCode();
    return attempt(async () => {
      if (!codeOk(form.otp)) throw new Error("Enter the 6-digit code from the SMS.");
      const email = form.email.trim();
      const { data } = await api.verifyOtp({ phone: toPhone(form.phone), otp: form.otp, purpose: "register", name: form.name.trim(), ...(email ? { email } : {}) });
      await finish(data, { verify: Boolean(email && data.user && !data.user.emailVerified), message: data.isNewUser === false ? "You already had an account, so we logged you in." : `Welcome to GadgetBaba, ${data.user?.name}` });
    });
  };

  return (
    <form onSubmit={submit}>
      <label className="field">
        <Icon name="user" />
        <input value={form.name} onChange={update("name")} placeholder="Full name" autoComplete="name" disabled={sent} aria-label="Full name" />
      </label>
      <label className="field">
        <Icon name="phone" />
        <input value={form.phone} onChange={update("phone")} placeholder="10-digit mobile number" inputMode="numeric" autoComplete="tel-national" disabled={sent} aria-label="Mobile number" />
      </label>
      <label className="field">
        <Icon name="mail" />
        <input value={form.email} onChange={update("email")} placeholder="Email (optional, for order updates)" autoComplete="email" disabled={sent} aria-label="Email" />
      </label>
      {sent ? (
        <label className="field">
          <Icon name="lock" />
          <input value={form.otp} onChange={update("otp")} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" aria-label="Code" autoFocus />
        </label>
      ) : null}
      {error ? <p className="auth__error">{error}</p> : null}
      {sent ? (
        <div className="auth__row">
          <button className="text-link" type="button" onClick={sendCode} disabled={left > 0 || busy}>
            {left ? `Resend in ${left}s` : "Resend code"}
          </button>
          <button className="text-link" type="button" onClick={() => setSent(false)}>
            Edit details
          </button>
        </div>
      ) : null}
      <button className="btn btn--block auth__submit" type="submit" disabled={busy}>
        {sent ? "Verify and create account" : "Send code"}
        <Icon name="arrow" />
      </button>
      <p className="hint">You can set a password later in your profile.</p>
    </form>
  );
}

// Email confirmation with a code: POST /auth/otp/send + /auth/otp/verify, purpose verify_email.
// The link in the email opens /verify-email (POST /auth/email/verify).
function VerifyEmail({ email, onDone }) {
  const { refreshUser, notify } = useStore();
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [left, startCooldown] = useCooldown();
  const { busy, error, attempt } = useForm();

  const autoSent = useRef(false);

  const send = (first = false) =>
    attempt(async () => {
      try {
        await api.sendOtp({ identifier: email, purpose: "verify_email" });
      } catch (err) {
        // A code may already be on its way (sent at sign-up); the first send should not show that as an error.
        if (!(first && err.code === "OTP_RATE_LIMITED")) throw err;
      }
      setSent(true);
      startCooldown();
    });

  useEffect(() => {
    if (autoSent.current) return;
    autoSent.current = true;
    send(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="auth__flow">
      <h2 id="auth-title">Confirm your email</h2>
      <p className="modal__lead">
        {sent ? <>We sent a 6-digit code to <strong>{email}</strong>. You can also click the link in that email.</> : `Sending a code to ${email}…`}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          attempt(async () => {
            if (!codeOk(code)) throw new Error("Enter the 6-digit code from the email.");
            await api.verifyOtp({ identifier: email, otp: code, purpose: "verify_email" });
            await refreshUser();
            notify("Email verified");
            onDone();
          });
        }}
      >
        <label className="field">
          <Icon name="mail" />
          <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" aria-label="Code" autoFocus />
        </label>
        {error ? <p className="auth__error">{error}</p> : null}
        <button className="btn btn--block auth__submit" type="submit" disabled={busy}>
          Confirm email <Icon name="arrow" />
        </button>
      </form>
      <div className="auth__row">
        <button className="text-link" type="button" onClick={() => send()} disabled={left > 0 || busy}>
          {left ? `Resend in ${left}s` : "Resend code"}
        </button>
        <button className="text-link" type="button" onClick={onDone}>
          Skip for now
        </button>
      </div>
    </div>
  );
}

// POST /auth/forgot-password, then /auth/reset-password with { identifier, otp, newPassword }.
function ForgotPassword({ onBack }) {
  const [identifier, setIdentifier] = useState("");
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ code: "", password: "", confirm: "" });
  const [done, setDone] = useState(false);
  const { busy, error, attempt } = useForm();
  const target = () => (identifier.includes("@") ? identifier.trim() : toPhone(identifier));
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: key === "code" ? event.target.value.replace(/\D/g, "").slice(0, 6) : event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    if (!sent) {
      attempt(async () => {
        if (!(phoneOk(identifier) || isEmail(identifier))) throw new Error("Enter your email or 10-digit mobile number.");
        await api.forgotPassword(target());
        setSent(true);
      });
      return;
    }
    attempt(async () => {
      if (!codeOk(form.code)) throw new Error("Enter the 6-digit code.");
      if (!strongPassword(form.password)) throw new Error(PASSWORD_HINT);
      if (form.password !== form.confirm) throw new Error("The two passwords do not match.");
      await api.resetPassword({ identifier: target(), otp: form.code, newPassword: form.password });
      setDone(true);
    });
  };

  return (
    <div className="auth__flow">
      <h2 id="auth-title">Reset your password</h2>
      {done ? (
        <>
          <p className="modal__lead">Your password is changed. Log in with the new one.</p>
          <button className="btn btn--block" type="button" onClick={onBack}>
            Back to login
          </button>
        </>
      ) : (
        <>
          <p className="modal__lead">{sent ? `If ${identifier} has an account, we sent it a 6-digit code.` : "Enter the email or mobile number on your account. We will send a code."}</p>
          <form onSubmit={submit}>
            <label className="field">
              <Icon name={identifier.includes("@") ? "mail" : "phone"} />
              <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="Email or mobile number" autoComplete="username" disabled={sent} aria-label="Email or mobile number" />
            </label>
            {sent ? (
              <>
                <label className="field">
                  <Icon name="lock" />
                  <input value={form.code} onChange={update("code")} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" aria-label="Code" />
                </label>
                <label className="field">
                  <Icon name="lock" />
                  <input type="password" value={form.password} onChange={update("password")} placeholder="New password" autoComplete="new-password" aria-label="New password" />
                </label>
                <label className="field">
                  <Icon name="lock" />
                  <input type="password" value={form.confirm} onChange={update("confirm")} placeholder="Type the new password again" autoComplete="new-password" aria-label="Repeat new password" />
                </label>
                <p className="hint">{PASSWORD_HINT}</p>
              </>
            ) : null}
            {error ? <p className="auth__error">{error}</p> : null}
            <button className="btn btn--block auth__submit" type="submit" disabled={busy}>
              {sent ? "Save new password" : "Send code"} <Icon name="arrow" />
            </button>
          </form>
          <button className="auth__switch auth__switch--btn" type="button" onClick={onBack}>
            Back to login
          </button>
        </>
      )}
    </div>
  );
}

// Demo data only: one-click accounts for the in-browser mock.
function DemoHint({ finish }) {
  const { busy, error, attempt } = useForm();
  const demo = (identifier) => attempt(async () => finish((await api.login(identifier, "demo")).data));
  return (
    <div className="demo-hint">
      <p>Demo data: any password works; any 6-digit code works except 000000.</p>
      <div className="demo-hint__row">
        <button type="button" disabled={busy} onClick={() => demo("aarav@example.com")}>Aarav (customer)</button>
        <button type="button" disabled={busy} onClick={() => demo("tanvi@example.com")}>Tanvi (affiliate)</button>
        <button type="button" onClick={() => { resetMock(); ["gadgetbaba-customer-session", "gadgetbaba-guest-cart", "gadgetbaba-guest-wishlist", "gadgetbaba-attribution"].forEach((key) => localStorage.removeItem(key)); window.location.reload(); }}>Reset demo data</button>
      </div>
      {error ? <p className="auth__error">{error}</p> : null}
    </div>
  );
}
