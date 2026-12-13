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
  const { session, login, register } = useSeller();
  const navigate = useNavigate();
  const registerMode = useLocation().pathname === "/register";
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session) navigate("/");
  }, [session, navigate]);

  if (session) return <Navigate to="/" replace />;

  function update(key) {
    return (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  function submit(event) {
    event.preventDefault();
    const message = registerMode ? register(form) : login(form.email, form.password);
    setError(message);
  }

  function useDemo(email) {
    setError(login(email, "demo"));
  }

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
        <p className="login__note">Admin review lives in the admin portal on port 5177. The two demos do not share data.</p>
      </section>
      <section className="login__panel">
        <h2>{registerMode ? "Create a seller account" : "Seller login"}</h2>
        <p className="lede">Any password works. Pick a demo account or register a new shop, which starts with KYC pending.</p>
        <form onSubmit={submit}>
          {registerMode ? (
            <>
              <Field label="Your name"><input value={form.name} onChange={update("name")} /></Field>
              <Field label="Business name"><input value={form.business} onChange={update("business")} /></Field>
              <Field label="City"><input value={form.city} onChange={update("city")} /></Field>
            </>
          ) : null}
          <Field label="Email"><input value={form.email} onChange={update("email")} autoComplete="username" /></Field>
          {registerMode ? <Field label="Mobile"><input value={form.phone} onChange={update("phone")} inputMode="numeric" /></Field> : null}
          <Field label="Password"><input type="password" value={form.password} onChange={update("password")} autoComplete="current-password" /></Field>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn--block" type="submit">{registerMode ? "Create account" : "Login"}</button>
        </form>
        {registerMode ? (
          <p className="switch">Already selling? <Link to="/login">Login</Link></p>
        ) : (
          <>
            <p className="switch">New shop? <Link to="/register">Register</Link></p>
            <div className="chips">
              {demos.map(([email, name, detail]) => (
                <button key={email} className="chip" type="button" onClick={() => useDemo(email)}>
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
