import { useEffect, useState } from "react";
import { api } from "../api/vendor";
import { uploadFile, uploadHint } from "../api/uploads";
import { useAuth } from "../context/Auth";
import { useApi } from "../hooks/useApi";
import { dayTime, label } from "../utils";
import { Field, PageHead, Pill, Status } from "../components/ui";

const DOC_HELP = {
  pan_card: "PAN card of the business or owner",
  gst_certificate: "GST registration certificate",
  cancelled_cheque: "Cancelled cheque for your payout bank account",
};

const MISSING_TEXT = { gstin: "GSTIN", pan: "PAN", bankAccount: "Bank account" };

// GET/PUT /vendor/kyc, documents and submit.
export default function Kyc() {
  const { run, refresh } = useAuth();
  const { data: kyc, loading, error, reload } = useApi(() => api.getKyc(), "kyc");
  const [form, setForm] = useState({ gstin: "", pan: "", accountHolderName: "", accountNumber: "", ifsc: "", bankName: "" });
  const [uploading, setUploading] = useState("");

  useEffect(() => {
    if (!kyc) return;
    setForm({
      gstin: kyc.gstin || "", pan: kyc.pan || "", accountHolderName: kyc.bankAccount?.accountHolderName || "", accountNumber: "",
      ifsc: kyc.bankAccount?.ifsc || "", bankName: kyc.bankAccount?.bankName || "",
    });
  }, [kyc]);

  if (!kyc) return <Status loading={loading} error={error} onRetry={reload} />;
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: ["gstin", "pan", "ifsc"].includes(key) ? event.target.value.toUpperCase() : event.target.value }));
  const done = async (promise) => {
    const result = await run(promise);
    if (result) {
      reload();
      refresh();
    }
    return result;
  };

  async function save(event) {
    event.preventDefault();
    const body = { gstin: form.gstin.trim(), pan: form.pan.trim() };
    // The bank account is replaced only when the full number is typed again.
    if (form.accountNumber.trim()) {
      body.bankAccount = { accountHolderName: form.accountHolderName.trim(), accountNumber: form.accountNumber.trim(), ifsc: form.ifsc.trim(), bankName: form.bankName.trim() };
    }
    await done(api.saveKyc(body));
  }

  async function attach(docType, file) {
    setUploading(docType);
    try {
      const stored = await uploadFile(file, "kyc_document");
      await done(api.addKycDocument({ docType, s3Key: stored.s3Key, url: stored.url, fileName: stored.fileName }));
    } catch (problem) {
      await run(Promise.reject(problem));
    } finally {
      setUploading("");
    }
  }

  const locked = !kyc.canEdit;
  return (
    <>
      <PageHead title="KYC" text="GadgetBaba checks these before your store goes live. Payouts go to this bank account.">
        <Pill status={kyc.kycStatus} />
      </PageHead>

      {kyc.kycStatus === "pending" ? <p className="banner-note muted">Submitted. GadgetBaba is reviewing it. You cannot change it until they reply.</p> : null}
      {kyc.kycStatus === "approved" ? <p className="banner-note">Approved. To change these details, contact your account executive.</p> : null}
      {["rejected", "correction_required"].includes(kyc.kycStatus) ? <p className="banner-note error">{label(kyc.kycStatus)}: {kyc.kycRemarks || "See the note from GadgetBaba."} Fix it and submit again.</p> : null}

      <form className="card form" onSubmit={save}>
        <h2>Tax details</h2>
        <fieldset disabled={locked} className="form-grid">
          <Field label="GSTIN" hint="15 characters, like 07ABCDE1234F1Z5. Leave empty if you are not GST registered."><input value={form.gstin} onChange={update("gstin")} maxLength={15} /></Field>
          <Field label="PAN" hint="Must match characters 3 to 12 of the GSTIN."><input value={form.pan} onChange={update("pan")} maxLength={10} required /></Field>
        </fieldset>
        <h2>Bank account for payouts</h2>
        {kyc.bankAccount ? <p className="muted">Saved: {kyc.bankAccount.bankName}, account ending {kyc.bankAccount.accountNumberLast4}. Type the full number only to change it.</p> : null}
        <fieldset disabled={locked} className="form-grid">
          <Field label="Account holder name"><input value={form.accountHolderName} onChange={update("accountHolderName")} required={!kyc.bankAccount} /></Field>
          <Field label="Account number"><input value={form.accountNumber} onChange={(event) => setForm((current) => ({ ...current, accountNumber: event.target.value.replace(/\D/g, "") }))} inputMode="numeric" required={!kyc.bankAccount} placeholder={kyc.bankAccount ? `•••• ${kyc.bankAccount.accountNumberLast4}` : ""} /></Field>
          <Field label="IFSC"><input value={form.ifsc} onChange={update("ifsc")} maxLength={11} required={!kyc.bankAccount} /></Field>
          <Field label="Bank name"><input value={form.bankName} onChange={update("bankName")} required={!kyc.bankAccount} /></Field>
        </fieldset>
        {locked ? null : <div className="row-actions"><button className="btn" type="submit">Save details</button></div>}
      </form>

      <section className="card">
        <h2>Documents</h2>
        <p className="muted">{uploadHint("kyc_document")}.</p>
        <ul className="doc-list">
          {kyc.requiredDocTypes.map((docType) => {
            const doc = kyc.kycDocuments.find((item) => item.docType === docType);
            return (
              <li key={docType}>
                <div>
                  <strong>{label(docType)}</strong>
                  <small>{DOC_HELP[docType]}</small>
                </div>
                <div className="doc-list__file">
                  {doc ? (doc.url ? <a href={doc.url} target="_blank" rel="noreferrer">{doc.fileName}</a> : <span>{doc.fileName}</span>) : <span className="warn">Missing</span>}
                </div>
                {locked ? null : (
                  <div className="doc-list__actions">
                    <label className="btn btn--ghost file-btn">
                      {uploading === docType ? "Uploading…" : doc ? "Replace" : "Upload"}
                      <input type="file" accept="application/pdf,image/jpeg,image/png" disabled={Boolean(uploading)} onChange={(event) => { const [file] = event.target.files; event.target.value = ""; if (file) attach(docType, file); }} />
                    </label>
                    {doc ? <button className="text-btn text-btn--danger" type="button" onClick={() => done(api.removeKycDocument(doc._id))}>Remove</button> : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {kyc.canEdit ? (
        <section className="card">
          <h2>Submit for review</h2>
          {kyc.missing.length ? <p className="muted">Still missing: {kyc.missing.map((key) => MISSING_TEXT[key] || label(key)).join(", ")}.</p> : <p>Everything is in. GadgetBaba usually replies within 2 working days.</p>}
          <button className="btn" type="button" disabled={!kyc.canSubmit} onClick={() => done(api.submitKyc())}>Submit KYC</button>
        </section>
      ) : null}

      {kyc.kycHistory?.length ? (
        <section className="card">
          <h2>History</h2>
          <ol className="timeline">
            {[...kyc.kycHistory].reverse().map((entry, index) => (
              <li key={index}>
                <strong>{label(entry.status)}</strong> <span className="muted">by {byWhom(entry)} · {dayTime(entry.timestamp)}</span>
                {entry.remarks ? <p>{entry.remarks}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </>
  );
}

// Live history stores the user id in "by"; the spec stores a role. Never show a raw id.
function byWhom(entry) {
  if (!/^[a-f0-9]{24}$/i.test(String(entry.by || ""))) return label(entry.by);
  return entry.status === "submitted" ? "you" : "GadgetBaba";
}
