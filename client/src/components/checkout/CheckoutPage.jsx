import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import { cartTotals } from "../../utils/pricing";
import { quoteCoupon } from "../../data/catalog";
import { formatInr } from "../../utils/currency";
import AddressForm from "../account/AddressForm";
import Shot from "../ui/Shot";

const payments = [
  { id: "Razorpay", text: "Cards, UPI, netbanking" },
  { id: "PhonePe", text: "UPI and PhonePe wallet" },
];

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, count, user, openAuth, addresses, addAddress, couponCode, applyCoupon, clearCoupon, placeOrder } = useStore();
  const [addressId, setAddressId] = useState(addresses[0]?.id || "");
  const [adding, setAdding] = useState(addresses.length === 0);
  const [payment, setPayment] = useState("Razorpay");
  const [draft, setDraft] = useState(couponCode);
  const [note, setNote] = useState("");
  const totals = cartTotals(cart, couponCode);
  const address = addresses.find((item) => item.id === addressId) || addresses[0];

  const apply = (event) => {
    event.preventDefault();
    const quote = quoteCoupon(draft, totals.subtotal);
    if (!quote.ok) {
      setNote(quote.message);
      return;
    }
    applyCoupon(draft, totals.subtotal);
    setNote(quote.message);
  };

  const place = () => {
    if (!user) {
      openAuth("login", "/checkout");
      return;
    }
    if (!address) {
      setAdding(true);
      return;
    }
    const order = placeOrder({ address, payment });
    if (order) navigate(`/orders/${order.id}/success`);
  };

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/cart">Cart</Link>
          <span>›</span>
          Checkout
        </p>
        <h1 className="page-title">Checkout</h1>
        {!cart.length ? (
          <p className="shop-empty">
            Your cart is empty. <Link to="/c/deals">Browse deals</Link>
          </p>
        ) : (
          <div className="cart-layout">
            <div className="cart-list">
              <section className="panel">
                <h2>Delivery address</h2>
                {addresses.map((item) => (
                  <label className={`choice ${address?.id === item.id ? "is-on" : ""}`} key={item.id}>
                    <input
                      type="radio"
                      name="address"
                      checked={address?.id === item.id}
                      onChange={() => setAddressId(item.id)}
                    />
                    <span>
                      <strong>
                        {item.name} · {item.label}
                      </strong>
                      <small>
                        {item.line}, {item.city}, {item.state} {item.pin} · {item.phone}
                      </small>
                    </span>
                  </label>
                ))}
                {adding ? (
                  <AddressForm
                    onSave={(next) => {
                      const saved = addAddress(next);
                      setAddressId(saved.id);
                      setAdding(false);
                    }}
                    onCancel={addresses.length ? () => setAdding(false) : null}
                  />
                ) : (
                  <button className="text-link" type="button" onClick={() => setAdding(true)}>
                    Add a new address
                  </button>
                )}
              </section>

              <section className="panel">
                <h2>Payment</h2>
                <p className="hint">Demo checkout. No money is charged.</p>
                {payments.map((item) => (
                  <label className={`choice ${payment === item.id ? "is-on" : ""}`} key={item.id}>
                    <input type="radio" name="payment" checked={payment === item.id} onChange={() => setPayment(item.id)} />
                    <span>
                      <strong>{item.id}</strong>
                      <small>{item.text}</small>
                    </span>
                  </label>
                ))}
              </section>

              <section className="panel">
                <h2>Items ({count})</h2>
                {cart.map((item) => (
                  <div className="mini-line" key={item.id}>
                    <Shot src={item.image} alt="" />
                    <span>
                      {item.name}
                      <small>
                        Qty {item.qty}
                        {item.detail ? ` · ${item.detail}` : ""}
                      </small>
                    </span>
                    <strong>{formatInr(item.price * item.qty)}</strong>
                  </div>
                ))}
              </section>
            </div>

            <aside className="summary">
              <h2>Order Summary</h2>
              <dl>
                <div>
                  <dt>MRP</dt>
                  <dd>{formatInr(totals.mrp)}</dd>
                </div>
                <div>
                  <dt>Discount</dt>
                  <dd className="is-green">-{formatInr(totals.savings)}</dd>
                </div>
                {totals.discount ? (
                  <div>
                    <dt>Coupon {couponCode}</dt>
                    <dd className="is-green">-{formatInr(totals.discount)}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Delivery</dt>
                  <dd className="is-green">FREE</dd>
                </div>
              </dl>
              <div className="summary__total">
                <strong>Total</strong>
                <strong>{formatInr(totals.total)}</strong>
              </div>
              <form className="coupon" onSubmit={apply}>
                <div className="coupon__row">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Coupon code"
                    aria-label="Coupon code"
                  />
                  <button type="submit">Apply</button>
                </div>
                {note ? <small className={note.includes("applied") ? "" : "is-bad"}>{note}</small> : null}
                {couponCode ? (
                  <button className="text-link" type="button" onClick={clearCoupon}>
                    Remove coupon
                  </button>
                ) : null}
              </form>
              <button className="btn btn--block" type="button" onClick={place}>
                {user ? `Pay with ${payment}` : "Login to place order"}
              </button>
              {!user ? <p className="hint">Login with password or OTP, then we bring you back here.</p> : null}
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
