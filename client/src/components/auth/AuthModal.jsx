import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import Icon from "../ui/Icons";

const empty = { name: "", identity: "", password: "", phone: "", otp: "", remember: true, showPassword: false };

export default function AuthModal() {
  const navigate = useNavigate();
  const { authOpen, authMode, setAuthMode, closeAuth, login, user, logout, notify } = useStore();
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
      finish({ name, identity: form.phone.trim(), phone: form.phone.trim(), email: "" });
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
    finish({
      name,
      identity,
      email: identity.includes("@") ? identity : "",
      phone: identity.includes("@") ? "" : identity,
    });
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

        {user ? (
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
                  <button className="text-link" type="button" onClick={() => setError("Password reset link sent if this account exists.")}>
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
