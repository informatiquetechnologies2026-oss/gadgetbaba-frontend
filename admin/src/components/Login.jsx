import { useState } from "react";
import { Navigate } from "react-router-dom";
import { ROLES, roleById } from "../data/roles";
import { useAdmin } from "../context/Store";
import { Field } from "./ui";

export default function Login() {
  const { state, login } = useAdmin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  if (state.session) return <Navigate to="/" replace />;

  const accounts = [
    ...ROLES.map((role) => ({ email: role.email, title: role.title, name: role.name })),
    ...state.team.filter((item) => item.active).map((item) => ({
      email: item.email,
      title: roleById(item.roleId)?.title || "Admin",
      name: item.name,
    })),
  ];

  function submit(event) {
    event.preventDefault();
    setError(login(email, password));
  }

  function useDemo(accountEmail) {
    setError(login(accountEmail, "demo"));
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
          <p>Super Admin, KYC, orders, catalog, revenue and onboarding share this panel. The menu follows the role.</p>
        </div>
        <p className="login__note">Demo only. Any password works. Seller data on port 5176 is a separate browser store.</p>
      </section>
      <section className="login__panel">
        <h2>Admin login</h2>
        <p className="lede">Choose a role to see how its menu changes.</p>
        <form onSubmit={submit}>
          <Field label="Email"><input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" /></Field>
          <Field label="Password"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></Field>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn--block" type="submit">Login</button>
        </form>
        <div className="chips">
          {accounts.map((account) => (
            <button key={account.email} className="chip" type="button" onClick={() => useDemo(account.email)}>
              <strong>{account.title}</strong>
              <span>{account.name}</span>
              <small>{account.email}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
