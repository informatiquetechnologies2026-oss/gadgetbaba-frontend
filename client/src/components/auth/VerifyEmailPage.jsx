import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";

// The link in the confirmation email: /verify-email?token=… → POST /auth/email/verify.
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { refreshUser, signedIn } = useStore();
  const [state, setState] = useState({ status: token ? "checking" : "failed", message: token ? "" : "This link has no token. Open the link from the email again." });

  useEffect(() => {
    if (!token) return;
    api.verifyEmail(token)
      .then(() => {
        setState({ status: "done", message: "Your email is confirmed. Order updates will go there." });
        if (signedIn) refreshUser();
      })
      .catch((error) => setState({ status: "failed", message: error.message }));
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="shop-page">
      <div className="container success">
        {state.status === "done" ? <p className="success__mark">✓</p> : null}
        <h1>{state.status === "checking" ? "Confirming your email…" : state.status === "done" ? "Email confirmed" : "Could not confirm your email"}</h1>
        {state.message ? <p>{state.message}</p> : null}
        {state.status !== "checking" ? (
          <div className="form-actions">
            <Link className="btn" to={signedIn ? "/account" : "/"}>{signedIn ? "Go to my account" : "Start shopping"}</Link>
          </div>
        ) : null}
      </div>
    </main>
  );
}
