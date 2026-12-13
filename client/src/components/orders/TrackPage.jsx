import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import { statusLabel } from "../../data/account";
import OrderTimeline from "./OrderTimeline";

export default function TrackPage() {
  const { orders } = useStore();
  const [value, setValue] = useState("");
  const [match, setMatch] = useState(null);
  const [miss, setMiss] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const needle = value.trim().toLowerCase();
    const found = orders.find(
      (order) => order.id.toLowerCase() === needle || order.address.phone === needle.replace(/\s/g, "")
    );
    setMatch(found || null);
    setMiss(!found);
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
            Order ID or mobile number
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="GB10421 or 9876543210"
              aria-label="Order ID or mobile number"
            />
          </label>
          <button className="btn" type="submit">
            Track
          </button>
        </form>
        {miss ? <p className="shop-empty">No order matches that ID or mobile number.</p> : null}
        {match ? (
          <section className="panel">
            <div className="order-card__top">
              <div>
                <strong>{match.id}</strong>
                <p>Placed on {match.placedOn}</p>
              </div>
              <span className="pill">{statusLabel(match.status)}</span>
            </div>
            <OrderTimeline status={match.status} />
            {match.partner ? (
              <p className="status-note">
                {match.partner} · AWB {match.awb}
              </p>
            ) : null}
            <Link className="text-link" to={`/orders/${match.id}`}>
              Open full order
            </Link>
          </section>
        ) : null}
      </div>
    </main>
  );
}
