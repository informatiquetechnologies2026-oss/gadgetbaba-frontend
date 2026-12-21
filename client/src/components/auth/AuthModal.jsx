import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import Icon from "../ui/Icons";

const empty = { name: "", identity: "", password: "", phone: "", otp: "", remember: true, showPassword: false };

export default function AuthModal() {
  const navigate = useNavigate();
  const { authOpen, authMode, setAuthMode, closeAuth, login, user, logout, notify, verifyEmail } = useStore();
  const [step, setStep] = useState("main");
  const [pending, setPending] = useState(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [useOtp, setUseOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);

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
    if (authOpen) {
      setStep("main");
      setPending(null);
      setError("");
    }
  }, [authOpen]);

  if (!authOpen) return null;

  const update = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const finish = (nextUser) => {
    const dest = login(nextUser);
    setForm(empty);
    setError("");
    setUseOtp(false);
    setOtpSent(false);
    if (dest) navigate(dest);
  };

  const submit = (event) => {
    event.preventDefault();
    if (useOtp) {
      if (!/^\d{10}$/.test(form.phone.trim())) {
        setError("Enter a 10-digit mobile number.");
        return;
      }
      if (authMode === "signup" && !form.name.trim()) {
        setError("Enter your full name.");
        return;
      }
      if (!otpSent) {
        setOtpSent(true);
        setError("");
        notify("OTP sent");
        return;
      }
      if (!/^\d{6}$/.test(form.otp.trim())) {
        setError("Enter the 6-digit OTP. Any code works in this demo.");
        return;
      }
      const name = form.name.trim() || `User ${form.phone.slice(-4)}`;
      finish({ name, identity: form.phone.trim(), phone: form.phone.trim(), email: "", phoneVerified: true });
      return;
    }

    if (!form.identity.trim() || !form.password.trim()) {
      setError("Enter your email or mobile number and password.");
      return;
    }
    if (authMode === "signup" && !form.name.trim()) {
      setError("Enter your full name.");
      return;
    }
    const identity = form.identity.trim();
    const name = form.name.trim() || identity.split("@")[0];
    const nextUser = {
      name,
      identity,
      email: identity.includes("@") ? identity : "",
      phone: identity.includes("@") ? "" : identity,
      emailVerified: authMode === "login" && identity.includes("@"),
    };
    // A new account with an email gets a confirmation code first (POST /auth/email/verify).
    if (authMode === "signup" && nextUser.email) {
      setPending(nextUser);
      setStep("verify");
      setError("");
      notify("Confirmation code sent");
      return;
    }
    finish(nextUser);
  };

  const switchMode = (mode) => {
    setAuthMode(mode);
    setError("");
    setOtpSent(false);
  };

  return (
    <div className="modal" role="presentation" onClick={closeAuth}>
      <div
        className="modal__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal__close" type="button" aria-label="Close" onClick={closeAuth}>
          <Icon name="close" />
        </button>

        {step === "verify" || (user && authMode === "verify-email") ? (
          <VerifyEmail
            email={pending?.email || user?.email}
            onVerified={() => {
              if (pending) finish({ ...pending, emailVerified: true });
              else {
                verifyEmail();
                closeAuth();
              }
            }}
            onSkip={() => (pending ? finish(pending) : closeAuth())}
          />
        ) : step === "forgot" ? (
          <ForgotPassword
            initial={form.identity}
            notify={notify}
            onBack={() => {
              setStep("main");
              setError("");
            }}
          />
        ) : user ? (
          <div className="auth__done">
            <h2 id="auth-title">You're signed in</h2>
            <p>
              Welcome back, <strong>{user.name}</strong>
            </p>
            <button
              className="btn btn--block"
              type="button"
              onClick={() => {
                closeAuth();
                navigate("/account");
              }}
            >
              My Account
            </button>
            <button className="btn btn--line btn--block" type="button" onClick={logout}>
              Logout
            </button>
          </div>
        ) : (
          <>
            <h2 id="auth-title">{useOtp ? "Verify your mobile" : "Welcome Back!"}</h2>
            <p className="modal__lead">
              {useOtp ? "Demo OTP: enter any 6-digit code." : "Login to your GadgetBaba account"}
            </p>

            <div className="auth__tabs" role="tablist">
              <button type="button" role="tab" aria-selected={authMode === "login"} className={authMode === "login" ? "is-active" : ""} onClick={() => switchMode("login")}>
                Login
              </button>
              <button type="button" role="tab" aria-selected={authMode === "signup"} className={authMode === "signup" ? "is-active" : ""} onClick={() => switchMode("signup")}>
                Sign Up
              </button>
            </div>

            <form onSubmit={submit}>
              {authMode === "signup" ? (
                <label className="field">
                  <Icon name="user" />
                  <input value={form.name} onChange={update("name")} placeholder="Enter your full name" autoComplete="name" />
                </label>
              ) : null}

              {useOtp ? (
                <>
                  <label className="field">
                    <Icon name="phone" />
                    <input
                      value={form.phone}
                      onChange={update("phone")}
                      placeholder="10-digit mobile number"
                      inputMode="numeric"
                      autoComplete="tel"
                    />
                  </label>
                  {otpSent ? (
                    <label className="field">
                      <Icon name="lock" />
                      <input
                        value={form.otp}
                        onChange={update("otp")}
                        placeholder="6-digit OTP"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                      />
                    </label>
                  ) : null}
                </>
              ) : (
                <>
                  <label className="field">
                    <Icon name="mail" />
                    <input
                      value={form.identity}
                      onChange={update("identity")}
                      placeholder="Enter your email or mobile number"
                      autoComplete="username"
                    />
                  </label>
                  <label className="field">
                    <Icon name="lock" />
                    <input
                      value={form.password}
                      onChange={update("password")}
                      type={form.showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      autoComplete={authMode === "login" ? "current-password" : "new-password"}
                    />
                    <button
                      className="field__eye"
                      type="button"
                      aria-label={form.showPassword ? "Hide password" : "Show password"}
                      onClick={() => setForm((current) => ({ ...current, showPassword: !current.showPassword }))}
                    >
                      <Icon name={form.showPassword ? "eye-off" : "eye"} />
                    </button>
                  </label>
                </>
              )}

              {error ? <p className="auth__error">{error}</p> : null}

              {useOtp ? null : (
                <div className="auth__row">
                  <label className="check">
                    <input type="checkbox" checked={form.remember} onChange={update("remember")} />
                    Remember me
                  </label>
                  <button className="text-link" type="button" onClick={() => { setStep("forgot"); setError(""); }}>
                    Forgot Password?
                  </button>
                </div>
              )}

              <button className="btn btn--block auth__submit" type="submit">
                {useOtp ? (otpSent ? "Verify OTP" : "Send OTP") : authMode === "login" ? "Login" : "Create Account"}
                <Icon name="arrow" />
              </button>
            </form>

            <button
              className="auth__switch auth__switch--btn"
              type="button"
              onClick={() => {
                setUseOtp((value) => !value);
                setOtpSent(false);
                setError("");
              }}
            >
              {useOtp ? "Use password instead" : "Use OTP instead"}
            </button>

            {useOtp ? null : (
              <>
                <p className="auth__or">OR</p>
                <button className="social" type="button" onClick={() => finish({ name: "Aarav Sharma", identity: "aarav@gmail.com", email: "aarav@gmail.com", phone: "9876543210" })}>
                  <span className="social__g">G</span>
                  Continue with Google
                </button>
                <button className="social" type="button" onClick={() => finish({ name: "Aarav Sharma", identity: "aarav@icloud.com", email: "aarav@icloud.com", phone: "9876543210" })}>
                  <span className="social__apple"></span>
                  Continue with Apple
                </button>
              </>
            )}

            <p className="auth__switch">
              {authMode === "login" ? "New to GadgetBaba? " : "Already have an account? "}
              <button type="button" onClick={() => switchMode(authMode === "login" ? "signup" : "login")}>
                {authMode === "login" ? "Create an Account" : "Login"}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

const codeOk = (value) => /^\d{6}$/.test(value.trim());

// Email confirmation after sign-up, or later from the account page.
function VerifyEmail({ email, onVerified, onSkip }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resent, setResent] = useState(false);

  return (
    <div className="auth__flow">
      <h2 id="auth-title">Confirm your email</h2>
      <p className="modal__lead">
        We sent a 6-digit code to <strong>{email}</strong>. Demo: any 6 digits work.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!codeOk(code)) {
            setError("Enter the 6-digit code from the email.");
            return;
          }
          onVerified();
        }}
      >
        <label className="field">
          <Icon name="mail" />
          <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" autoFocus />
        </label>
        {error ? <p className="auth__error">{error}</p> : null}
        <button className="btn btn--block auth__submit" type="submit">
          Confirm email <Icon name="arrow" />
        </button>
      </form>
      <div className="auth__row">
        <button className="text-link" type="button" onClick={() => setResent(true)} disabled={resent}>
          {resent ? "Code sent again" : "Resend code"}
        </button>
        <button className="text-link" type="button" onClick={onSkip}>
          Skip for now
        </button>
      </div>
    </div>
  );
}

// POST /auth/forgot-password, then /auth/otp/verify (reset_password) and /auth/reset-password.
function ForgotPassword({ initial, onBack, notify }) {
  const [identity, setIdentity] = useState(initial || "");
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ code: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const isEmail = identity.includes("@");

  const submit = (event) => {
    event.preventDefault();
    if (!sent) {
      const value = identity.trim();
      if (!(/^\d{10}$/.test(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
        setError("Enter your email or 10-digit mobile number.");
        return;
      }
      setSent(true);
      setError("");
      notify("Code sent");
      return;
    }
    if (!codeOk(form.code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    if (form.password.length < 8) {
      setError("Use at least 8 characters for the new password.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setDone(true);
  };

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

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
          <p className="modal__lead">
            {sent
              ? `We sent a 6-digit code to ${isEmail ? "your email" : "your mobile"}. Demo: any 6 digits work.`
              : "Enter the email or mobile number on your account. We will send a code."}
          </p>
          <form onSubmit={submit}>
            <label className="field">
              <Icon name={isEmail ? "mail" : "phone"} />
              <input value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="Email or mobile number" autoComplete="username" disabled={sent} />
            </label>
            {sent ? (
              <>
                <label className="field">
                  <Icon name="lock" />
                  <input value={form.code} onChange={update("code")} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
                </label>
                <label className="field">
                  <Icon name="lock" />
                  <input type="password" value={form.password} onChange={update("password")} placeholder="New password" autoComplete="new-password" />
                </label>
                <label className="field">
                  <Icon name="lock" />
                  <input type="password" value={form.confirm} onChange={update("confirm")} placeholder="Type the new password again" autoComplete="new-password" />
                </label>
              </>
            ) : null}
            {error ? <p className="auth__error">{error}</p> : null}
            <button className="btn btn--block auth__submit" type="submit">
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
