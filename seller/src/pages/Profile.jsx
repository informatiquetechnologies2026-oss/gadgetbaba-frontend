import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/vendor";
import { localPhone, toPhone } from "../api/client";
import { USE_MOCK } from "../api/config";
import { uploadFile, uploadHint } from "../api/uploads";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { Field, PageHead, Pill, Status } from "../components/ui";
import { VerifyPhone } from "./Dashboard";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

const emptyAddress = { contactName: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };
const toAddress = (value) => ({ ...emptyAddress, ...(value || {}), phone: localPhone(value?.phone || "") });

// GET/PUT /vendor/profile, plus password, email and phone checks.
export default function Profile() {
  const { user, run, refresh } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.getProfile(), "profile");
  const [form, setForm] = useState(null);
  const [logoBusy, setLogoBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    const { vendor } = data;
    setForm({
      name: data.user.name, storeName: vendor.storeName, businessName: vendor.businessName, storeLogo: vendor.storeLogo || "",
      supportEmail: vendor.supportEmail || "", supportPhone: localPhone(vendor.supportPhone || ""),
      businessAddress: toAddress(vendor.businessAddress), pickupAddress: toAddress(vendor.pickupAddress),
    });
  }, [data]);

  if (!data || !form) return <Status loading={loading} error={error} onRetry={reload} />;
  const { vendor } = data;
  const businessLocked = vendor.kycStatus === "approved";
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const updateAddress = (which, key) => (event) => {
    const value = key === "phone" || key === "pincode" ? event.target.value.replace(/\D/g, "").slice(0, key === "phone" ? 10 : 6) : event.target.value;
    setForm((current) => ({ ...current, [which]: { ...current[which], [key]: value } }));
  };

  async function changeLogo(event) {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    setLogoBusy(true);
    try {
      const stored = await uploadFile(file, "store_logo");
      setForm((current) => ({ ...current, storeLogo: stored.url || stored.s3Key }));
    } catch (problem) {
      await run(Promise.reject(problem));
    } finally {
      setLogoBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    const { businessAddress, pickupAddress } = form;
    const body = {
      name: form.name.trim(), storeName: form.storeName.trim(), storeLogo: form.storeLogo, supportEmail: form.supportEmail.trim(),
      supportPhone: form.supportPhone ? toPhone(form.supportPhone) : "",
      pickupAddress: { ...pickupAddress, phone: toPhone(pickupAddress.phone) },
    };
    if (!businessLocked) body.businessName = form.businessName.trim();
    if (businessAddress.line1.trim()) {
      const { contactName, phone, ...rest } = businessAddress;
      body.businessAddress = rest;
    }
    if (await run(api.updateProfile(body))) {
      reload();
      refresh();
    }
  }

  const logoShown = /^(https?:|data:|blob:)/.test(form.storeLogo);
  return (
    <>
      <PageHead title="Profile" text="Your store details, the pickup address couriers collect from, and your login.">
        <Pill status={vendor.kycStatus} />
      </PageHead>

      {!user?.phoneVerified ? <VerifyPhone /> : null}
      {!data.user.emailVerified ? <VerifyEmailBanner email={data.user.email} /> : null}

      <div className="detail-grid">
        <section className="card">
          <h2>Account</h2>
          <dl className="facts">
            <div><dt>Email</dt><dd>{data.user.email} {data.user.emailVerified ? <Pill status="approved">Verified</Pill> : <Pill status="pending">Not verified</Pill>}</dd></div>
            <div><dt>Mobile</dt><dd>{data.user.phone} {data.user.phoneVerified ? <Pill status="approved">Verified</Pill> : <Pill status="pending">Not verified</Pill>}</dd></div>
            <div><dt>GSTIN</dt><dd>{vendor.gstin || "—"}</dd></div>
            <div><dt>Payout account</dt><dd>{vendor.bankAccount ? `${vendor.bankAccount.bankName} ···· ${vendor.bankAccount.accountNumberLast4}` : <Link to="/kyc">Add in KYC</Link>}</dd></div>
          </dl>
        </section>
        <section className="card">
          <h2>Your GadgetBaba executive</h2>
          {vendor.assignedExecutive ? (
            <dl className="facts">
              <div><dt>Name</dt><dd>{vendor.assignedExecutive.name}</dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${vendor.assignedExecutive.email}`}>{vendor.assignedExecutive.email}</a></dd></div>
              {vendor.assignedExecutive.phone ? <div><dt>Phone</dt><dd><a href={`tel:${vendor.assignedExecutive.phone}`}>{vendor.assignedExecutive.phone}</a></dd></div> : null}
            </dl>
          ) : <p className="muted">GadgetBaba has not assigned an executive yet.</p>}
        </section>
      </div>

      <form className="card form" onSubmit={save}>
        <h2>Store</h2>
        <div className="logo-row">
          {logoShown ? <img className="logo-preview" src={form.storeLogo} alt="Store logo" /> : <span className="logo-preview logo-preview--empty">{form.storeName.slice(0, 1)}</span>}
          <label className="btn btn--ghost file-btn">
            {logoBusy ? "Uploading…" : form.storeLogo ? "Change logo" : "Upload logo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={changeLogo} disabled={logoBusy} />
          </label>
          <small className="muted">{uploadHint("store_logo")}</small>
        </div>
        <div className="form-grid">
          <Field label="Your name"><input value={form.name} onChange={update("name")} required minLength={2} /></Field>
          <Field label="Store name" hint="Customers see this on your products."><input value={form.storeName} onChange={update("storeName")} required minLength={3} /></Field>
          <Field label="Registered business name" hint={businessLocked ? "Locked after KYC approval. Ask your executive to change it." : "As on your GST certificate."}>
            <input value={form.businessName} onChange={update("businessName")} disabled={businessLocked} minLength={3} />
          </Field>
          <span />
          <Field label="Support email"><input type="email" value={form.supportEmail} onChange={update("supportEmail")} /></Field>
          <Field label="Support phone"><input value={form.supportPhone} onChange={(event) => setForm((current) => ({ ...current, supportPhone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} inputMode="numeric" pattern="[6-9]\d{9}" /></Field>
        </div>

        <h2>Pickup address</h2>
        <p className="muted">Couriers collect packages from here. Needed before an order can be marked ready for dispatch.</p>
        <AddressFields value={form.pickupAddress} onChange={(key) => updateAddress("pickupAddress", key)} contact required />

        <h2>Business address</h2>
        <p className="muted">Optional. Used on invoices if it is different from the pickup address.</p>
        <AddressFields value={form.businessAddress} onChange={(key) => updateAddress("businessAddress", key)} />

        <div className="row-actions"><button className="btn" type="submit">Save profile</button></div>
      </form>

      <ChangePassword />
    </>
  );
}

function AddressFields({ value, onChange, contact = false, required = false }) {
  return (
    <div className="form-grid">
      {contact ? <Field label="Contact person"><input value={value.contactName} onChange={onChange("contactName")} required={required} /></Field> : null}
      {contact ? <Field label="Contact phone"><input value={value.phone} onChange={onChange("phone")} inputMode="numeric" pattern="[6-9]\d{9}" required={required} /></Field> : null}
      <Field label="Address line 1"><input value={value.line1} onChange={onChange("line1")} required={required} /></Field>
      <Field label="Address line 2"><input value={value.line2} onChange={onChange("line2")} /></Field>
      <Field label="City"><input value={value.city} onChange={onChange("city")} required={required} /></Field>
      <Field label="State">
        <select value={value.state} onChange={onChange("state")} required={required}>
          <option value="">Choose a state</option>
          {STATES.map((state) => <option key={state}>{state}</option>)}
        </select>
      </Field>
      <Field label="Pincode"><input value={value.pincode} onChange={onChange("pincode")} inputMode="numeric" pattern="\d{6}" required={required} /></Field>
    </div>
  );
}

// POST /auth/email/send-verification
function VerifyEmailBanner({ email }) {
  const { run } = useAuth();
  const [demoToken, setDemoToken] = useState("");
  async function send() {
    const result = await run(api.sendEmailVerification());
    if (result?.data?.demoToken) setDemoToken(result.data.demoToken);
  }
  return (
    <section className="banner banner--stack">
      <div>
        <strong>Verify your email</strong>
        <p>We send payout statements and KYC results to {email}.</p>
      </div>
      <div className="inline-form">
        <button className="btn" type="button" onClick={send}>Send verification link</button>
        {USE_MOCK && demoToken ? <Link className="text-btn" to={`/verify-email?token=${encodeURIComponent(demoToken)}`}>Demo: open the link from the email</Link> : null}
      </div>
    </section>
  );
}

// PATCH /auth/change-password
function ChangePassword() {
  const { run } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (form.newPassword !== form.confirm) {
      setError("The new passwords do not match.");
      return;
    }
    setError("");
    if (await run(api.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }))) setForm({ currentPassword: "", newPassword: "", confirm: "" });
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Change password</h2>
      <div className="form-grid form-grid--3">
        <Field label="Current password"><input type="password" value={form.currentPassword} onChange={update("currentPassword")} autoComplete="current-password" required /></Field>
        <Field label="New password" hint="8+ characters with an uppercase letter, a lowercase letter and a number."><input type="password" value={form.newPassword} onChange={update("newPassword")} autoComplete="new-password" required minLength={8} /></Field>
        <Field label="Repeat new password"><input type="password" value={form.confirm} onChange={update("confirm")} autoComplete="new-password" required /></Field>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className="row-actions"><button className="btn" type="submit">Change password</button></div>
    </form>
  );
}
