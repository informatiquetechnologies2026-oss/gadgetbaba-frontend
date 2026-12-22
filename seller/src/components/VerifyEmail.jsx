import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/vendor";
import { useAuth } from "../context/Auth";

// Opened from the email: /verify-email?token=…  (POST /auth/email/verify)
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { user, refresh } = useAuth();
  const [state, setState] = useState({ busy: Boolean(token), text: token ? "" : "This link has no token. Ask for a new link from your profile.", ok: false });

  useEffect(() => {
    if (!token) return;
    api
      .verifyEmail(token)
      .then((result) => {
        setState({ busy: false, text: result.message || "Email verified.", ok: true });
        refresh();
      })
      .catch((error) => setState({ busy: false, text: error.message, ok: false }));
  }, [token, refresh]);

  return (
    <div className="center-card">
      <section className="card">
        <h1>Email confirmation</h1>
        <p className={state.ok ? "" : state.busy ? "muted" : "error"}>{state.busy ? "Checking the link…" : state.text}</p>
        <Link className="btn" to={user ? "/profile" : "/login"}>{user ? "Back to profile" : "Go to login"}</Link>
      </section>
    </div>
  );
}
