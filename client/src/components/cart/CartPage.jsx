import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { cartPerks, suggestions } from "../../data/cart";
import { quoteCoupon, stockLabel, stockOf } from "../../data/catalog";
import { useStore } from "../../context/StoreContext";
import { cartTotals } from "../../utils/pricing";
import { formatInr } from "../../utils/currency";
import Icon from "../ui/Icons";
import Shot from "../ui/Shot";

export default function CartPage() {
  const navigate = useNavigate();
  const { cart, count, wishlist, addToCart, removeFromCart, setQty, saveForLater, toggleWishlist, openAuth, user, couponCode, applyCoupon, clearCoupon, notify } = useStore();
  const [coupon, setCoupon] = useState(couponCode);
  const [couponNote, setCouponNote] = useState("");
  const [noteOk, setNoteOk] = useState(false);
  const totals = cartTotals(cart, couponCode);

  const onApply = (event) => {
    event.preventDefault();
    const quote = quoteCoupon(coupon, totals.subtotal);
    setCouponNote(quote.message);
    setNoteOk(quote.ok);
    if (quote.ok) applyCoupon(coupon, totals.subtotal);
  };

  const short = cart.find((item) => {
    const stock = stockOf(item.id);
    return stock !== null && item.qty > stock;
  });

  const checkout = () => {
    if (!cart.length) return;
    if (short) {
      notify(`${short.name}: ${stockOf(short.id) > 0 ? `only ${stockOf(short.id)} left` : "out of stock"}. Update the cart to continue.`);
      return;
    }
    if (!user) {
      openAuth("login", "/checkout");
      return;
    }
    navigate("/checkout");
  };

  return (
    <main className="cart-page">
      <div className="container">
        <p className="crumbs">
          <button type="button" onClick={() => navigate("/")}>
            Home
          </button>
          <span>›</span>
          Cart
        </p>

        <div className="cart-head">
          <h1>
            My Cart <span>({count} items)</span>
          </h1>
          <button className="text-link" type="button" onClick={() => navigate("/")}>
            ‹ Continue Shopping
          </button>
        </div>

        <div className="cart-layout">
          <section className="cart-list">
            {cart.length === 0 ? (
              <p className="empty">Your cart is empty. Continue shopping to add gadgets.</p>
            ) : (
              cart.map((item) => (
                <article className="cart-item" key={item.id}>
                  <div className="cart-item__photo">
                    <Shot src={item.image} alt={item.name} />
                  </div>
                  <div className="cart-item__info">
                    <h2>{item.name}</h2>
                    <p>{item.detail}</p>
                    {(() => {
                      const stock = stockOf(item.id);
                      const state = stockLabel(stock);
                      if (stock !== null && stock > 0 && item.qty > stock) return <p className="stock stock--out">Only {stock} left. Lower the quantity to check out.</p>;
                      return <p className={`stock stock--${state.tone}`}>{state.text}</p>;
                    })()}
                    {item.badge ? <span className="best">{item.badge}</span> : null}
                    <div className="qty" aria-label={`Quantity for ${item.name}`}>
                      <button type="button" onClick={() => setQty(item.id, item.qty - 1)} aria-label="Decrease quantity">
                        −
                      </button>
                      <span>{item.qty}</span>
                      <button type="button" onClick={() => setQty(item.id, item.qty + 1)} aria-label="Increase quantity">
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-item__price">
                    <strong>{formatInr(item.price)}</strong>
                    <s>{formatInr(item.mrp)}</s>
                    <em>{item.off}% OFF</em>
                    <div className="cart-item__links">
                      <button type="button" onClick={() => saveForLater(item.id)}>
                        Save for Later
                      </button>
                      <span>|</span>
                      <button type="button" onClick={() => removeFromCart(item.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>

          <aside className="summary">
            <h2>Order Summary</h2>
            <dl>
              <div>
                <dt>MRP ({count} items)</dt>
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
                <dt>Delivery Charge</dt>
                <dd className="is-green">FREE</dd>
              </div>
            </dl>
            <div className="summary__total">
              <div>
                <strong>Total Amount</strong>
                <small>Inclusive of all taxes</small>
              </div>
              <strong>{formatInr(totals.total)}</strong>
            </div>
            <button className="btn btn--block" type="button" onClick={checkout} disabled={!cart.length}>
              Proceed to Checkout
              <Icon name="arrow" />
            </button>

            <form className="coupon" onSubmit={onApply}>
              <p>
                <Icon name="tag" /> Have a Coupon Code?
              </p>
              <div className="coupon__row">
                <input
                  value={coupon}
                  onChange={(event) => setCoupon(event.target.value)}
                  placeholder="Coupon code"
                  aria-label="Coupon code"
                />
                <button type="submit">Apply</button>
              </div>
              {couponNote ? <small className={noteOk ? "" : "is-bad"}>{couponNote}</small> : null}
              {couponCode ? (
                <button className="text-link" type="button" onClick={clearCoupon}>
                  Remove coupon
                </button>
              ) : null}
            </form>

            <div className="safe-pay">
              <p>
                <Icon name="shield" /> 100% Safe & Secure Payments
              </p>
              <div className="pay-logos" aria-label="Visa, Mastercard, UPI, RuPay">
                <span>VISA</span>
                <span className="mc">MC</span>
                <span>UPI</span>
                <span>RuPay</span>
              </div>
              <small>Your payment information is always safe with us.</small>
            </div>
          </aside>
        </div>

        <section className="also">
          <div className="section-head">
            <h2>You May Also Like</h2>
            <button className="text-link" type="button" onClick={() => navigate("/")}>
              View All <Icon name="arrow" />
            </button>
          </div>
          <div className="also__grid">
            {suggestions.map((item) => (
              <article className="also-card" key={item.id}>
                <button
                  className={`wish ${wishlist.includes(item.id) ? "is-on" : ""}`}
                  type="button"
                  aria-label={wishlist.includes(item.id) ? "Remove from wishlist" : "Add to wishlist"}
                  onClick={() => toggleWishlist(item.id)}
                >
                  <Icon name="heart" />
                </button>
                <button className="also-card__open" type="button" onClick={() => navigate(`/product/${item.id}`)}>
                  <div className="also-card__photo">
                    <Shot src={item.image} alt={item.name} />
                  </div>
                  <h3>{item.name}</h3>
                </button>
                <p className="price">
                  <strong>{formatInr(item.price)}</strong>
                  <s>{formatInr(item.mrp)}</s>
                </p>
                <span className="also-card__off">{item.off}% OFF</span>
                <button className="btn btn--block" type="button" onClick={() => addToCart(item)}>
                  Add to Cart
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="perks" aria-label="Shopping benefits">
        <div className="container perks__grid">
          {cartPerks.map((perk) => (
            <article key={perk.title}>
              <Icon name={perk.icon} />
              <div>
                <h3>{perk.title}</h3>
                <p>{perk.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
