import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/shop";
import { day, localPhone, statusLabel, statusTone } from "../../utils/shop";
import OrderTimeline from "./OrderTimeline";

// GET /orders/track: order number plus the mobile number on the order, no login needed.
export default function TrackPage() {
  const [form, setForm] = useState({ orderNumber: "", phone: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.orderNumber.trim() || localPhone(form.phone).length !== 10) {
      setError("Enter the order number and the 10-digit mobile number used for the order.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data } = await api.track(form.orderNumber.trim(), localPhone(form.phone));
      setResult(data);
    } catch (problem) {
      setResult(null);
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="shop-page">
      <div className="container narrow">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          Track Order
        </p>
        <h1 className="page-title">Track Order</h1>
        <form className="panel track-form" onSubmit={submit}>
          <label>
            Order number
            <input value={form.orderNumber} onChange={(event) => setForm((current) => ({ ...current, orderNumber: event.target.value }))} placeholder="GB-2026-10421" />
          </label>
          <label>
            Mobile number on the order
            <input value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} placeholder="9876543210" inputMode="numeric" />
          </label>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? "Checking…" : "Track"}
          </button>
        </form>
        {error ? <p className="shop-empty">{error}</p> : null}
        {result ? (
          <section className="panel">
            <div className="order-card__top">
              <div>
                <strong>{result.orderNumber}</strong>
                {result.createdAt ? <p>Placed on {day(result.createdAt)}</p> : null}
              </div>
              <span className={`pill ${statusTone(result.status)}`}>{statusLabel(result.status)}</span>
            </div>
            {result.subOrders.map((sub, index) => (
              <div className="shipment" key={index}>
                {result.subOrders.length > 1 ? (
                  <p className="hint">
                    Shipment {index + 1} · {sub.seller?.storeName} · {sub.itemCount} item{sub.itemCount === 1 ? "" : "s"}
                  </p>
                ) : null}
                <OrderTimeline status={sub.orderStatus} history={sub.statusHistory} />
                {sub.trackingNumber ? (
                  <p className="status-note">
                    {sub.deliveryPartner} · AWB {sub.trackingNumber}
                    {sub.trackingUrl ? (
                      <>
                        {" · "}
                        <a href={sub.trackingUrl} target="_blank" rel="noreferrer">Track with courier</a>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </div>
            ))}
            <p className="hint">Log in to see the items and address, cancel or return.</p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
