import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { referralToken } from "../../utils/affiliate";
import { formatInr } from "../../utils/currency";
import AddressForm, { addressText } from "../account/AddressForm";
import { CouponBox, OrderSummary } from "../cart/CartPage";
import Shot from "../ui/Shot";
import { usePayment } from "./Payment";

const GATEWAYS = {
  razorpay: ["Razorpay", "Cards, UPI, netbanking and wallets"],
  phonepe: ["PhonePe", "UPI and PhonePe wallet"],
};

const newKey = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

// POST /checkout holds the stock for 15 minutes and starts the payment.
export default function CheckoutPage() {
  const { cart, count, user, signedIn, openAuth, config, setCart, notify, run } = useStore();
  const addresses = useApi(() => api.addresses(), "addresses", { enabled: signedIn });
  const [addressId, setAddressId] = useState("");
  const [adding, setAdding] = useState(false);
  const [gateway, setGateway] = useState(config.enabledGateways[0] || "razorpay");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const key = useRef(newKey());
  const { pay, dialog } = usePayment();
  const list = addresses.data || [];
  const address = list.find((item) => item._id === addressId) || list[0];

  useEffect(() => {
    if (addresses.data && !addresses.data.length) setAdding(true);
  }, [addresses.data]);

  if (!signedIn) {
    return (
      <main className="shop-page">
        <div className="container narrow">
          <h1 className="page-title">Checkout</h1>
          <p className="shop-empty">Log in to choose an address and pay. Your cart stays as it is.</p>
          <button className="btn" type="button" onClick={() => openAuth("login", "/checkout")}>
            Login / Sign Up
          </button>
        </div>
      </main>
    );
  }

  const saveAddress = async (body) => {
    const result = await run(api.addAddress(body));
    if (!result) return false;
    setAddressId(result.data._id);
    setAdding(false);
    addresses.reload();
    return true;
  };

  const place = async () => {
    if (!address) {
      setAdding(true);
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      const body = { addressId: address._id, paymentGateway: gateway, redirectUrl: `${window.location.origin}/payment/return` };
      const referral = referralToken();
      if (referral) body.referral = referral;
      const { data } = await api.checkout(body, key.current);
      key.current = newKey();
      await pay(data);
    } catch (error) {
      // 409 PRICE_CHANGED / OUT_OF_STOCK come back with the updated cart.
      if (error.data?.items) setCart(error.data);
      key.current = newKey();
      setProblem(error.message);
      notify(error.message, "bad");
    } finally {
      setBusy(false);
    }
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
        {!cart.items.length ? (
          <p className="shop-empty">
            Your cart is empty. <Link to="/c/deals">Browse deals</Link>
          </p>
        ) : (
          <div className="cart-layout">
            <div className="cart-list">
              <section className="panel">
                <h2>Delivery address</h2>
                {addresses.loading && !addresses.data ? <p className="hint">Loading your addresses…</p> : null}
                {addresses.error ? <p className="auth__error">{addresses.error}</p> : null}
                {list.map((item) => (
                  <label className={`choice ${address?._id === item._id ? "is-on" : ""}`} key={item._id}>
                    <input type="radio" name="address" checked={address?._id === item._id} onChange={() => setAddressId(item._id)} />
                    <span>
                      <strong>
                        {item.fullName} · {item.label}
                        {item.isDefault ? " · default" : ""}
                      </strong>
                      <small>
                        {addressText(item)} · {item.phone}
                      </small>
                    </span>
                  </label>
                ))}
                {adding ? (
                  <AddressForm onSave={saveAddress} onCancel={list.length ? () => setAdding(false) : null} defaultName={user.name} defaultPhone={user.phone} />
                ) : (
                  <button className="text-link" type="button" onClick={() => setAdding(true)}>
                    Add a new address
                  </button>
                )}
              </section>

              <section className="panel">
                <h2>Payment</h2>
                {config.enabledGateways.map((id) => (
                  <label className={`choice ${gateway === id ? "is-on" : ""}`} key={id}>
                    <input type="radio" name="payment" checked={gateway === id} onChange={() => setGateway(id)} />
                    <span>
                      <strong>{GATEWAYS[id]?.[0] || id}</strong>
                      <small>{GATEWAYS[id]?.[1]}</small>
                    </span>
                  </label>
                ))}
                <p className="hint">Your items are held for 15 minutes while you pay.</p>
              </section>

              <section className="panel">
                <h2>Items ({count})</h2>
                {cart.items.map((item) => (
                  <div className="mini-line" key={item.productId}>
                    <Shot src={item.image} alt="" />
                    <span>
                      {item.title}
                      <small>
                        Qty {item.quantity}
                        {item.seller?.storeName ? ` · Sold by ${item.seller.storeName}` : ""}
                      </small>
                      {item.issue ? <small className="is-bad">{item.issue === "price_changed" ? `Price changed to ${formatInr(item.sellingPrice)}` : "Not enough stock. Update your cart."}</small> : null}
                    </span>
                    <strong>{formatInr(item.lineTotal)}</strong>
                  </div>
                ))}
              </section>
            </div>

            <OrderSummary cart={cart} count={count}>
              <CouponBox />
              {problem ? <p className="auth__error">{problem}</p> : null}
              <button className="btn btn--block" type="button" onClick={place} disabled={busy || !address}>
                {busy ? "Starting payment…" : `Pay ${formatInr(cart.totals.grandTotal)} with ${GATEWAYS[gateway]?.[0] || gateway}`}
              </button>
              {!address ? <p className="hint">Add a delivery address first.</p> : null}
            </OrderSummary>
          </div>
        )}
      </div>
      {dialog}
    </main>
  );
}
