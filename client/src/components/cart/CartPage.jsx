import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import ProductCard from "../catalog/ProductCard";
import Icon from "../ui/Icons";
import Shot from "../ui/Shot";

const PERKS = [
  { icon: "truck", title: "Free Shipping", text: "On orders over ₹499" },
  { icon: "return", title: "Easy Returns", text: "7-day return window" },
  { icon: "shield", title: "Secure Payments", text: "Razorpay and PhonePe" },
  { icon: "badge", title: "Genuine Products", text: "From verified sellers" },
];

// Totals from GET /cart (signed in) or the browser cart (guest).
export function OrderSummary({ cart, count, children }) {
  const { totals } = cart;
  return (
    <aside className="summary">
      <h2>Order Summary</h2>
      <dl>
        <div>
          <dt>MRP ({count} items)</dt>
          <dd>{formatInr(totals.mrpTotal)}</dd>
        </div>
        {totals.savings ? (
          <div>
            <dt>Discount</dt>
            <dd className="is-green">-{formatInr(totals.savings)}</dd>
          </div>
        ) : null}
        {totals.couponDiscount ? (
          <div>
            <dt>Coupon {cart.couponCode}</dt>
            <dd className="is-green">-{formatInr(totals.couponDiscount)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Delivery</dt>
          <dd className={totals.shipping ? "" : "is-green"}>{totals.shipping ? formatInr(totals.shipping) : "FREE"}</dd>
        </div>
      </dl>
      <div className="summary__total">
        <div>
          <strong>Total Amount</strong>
          <small>Inclusive of all taxes</small>
        </div>
        <strong>{formatInr(totals.grandTotal)}</strong>
      </div>
      {children}
    </aside>
  );
}

// POST/DELETE /cart/coupon.
export function CouponBox() {
  const { cart, applyCoupon, clearCoupon, signedIn } = useStore();
  const [code, setCode] = useState(cart.couponCode || "");
  const [note, setNote] = useState(null);

  useEffect(() => setCode(cart.couponCode || ""), [cart.couponCode]);

  const submit = async (event) => {
    event.preventDefault();
    if (!code.trim()) return;
    setNote(await applyCoupon(code.trim()));
  };

  return (
    <form className="coupon" onSubmit={submit}>
      <p>
        <Icon name="tag" /> Have a Coupon Code?
      </p>
      <div className="coupon__row">
        <input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" disabled={Boolean(cart.couponCode)} />
        {cart.couponCode ? (
          <button type="button" onClick={() => { setNote(null); clearCoupon(); }}>Remove</button>
        ) : (
          <button type="submit">Apply</button>
        )}
      </div>
      {note ? <small className={note.ok ? "" : "is-bad"}>{note.message}</small> : null}
      {cart.couponIssue ? <small className="is-bad">{cart.couponCode}: {cart.couponIssue}</small> : null}
      {!signedIn ? <small>Log in to use a coupon.</small> : null}
    </form>
  );
}

export default function CartPage() {
  const navigate = useNavigate();
  const { cart, count, setQty, removeFromCart, saveForLater, openAuth, signedIn, notify, config } = useStore();
  const [suggestions, setSuggestions] = useState([]);
  const blocked = cart.items.find((item) => item.issue === "out_of_stock");

  useEffect(() => {
    api.products({ sort: "discount", inStock: "true", limit: 8 })
      .then(({ data }) => setSuggestions(data))
      .catch(() => setSuggestions([]));
  }, []);

  const checkout = () => {
    if (!cart.items.length) return;
    if (blocked) {
      notify(`${blocked.title} is out of stock or short. Lower the quantity or remove it.`, "bad");
      return;
    }
    if (!signedIn) {
      openAuth("login", "/checkout");
      return;
    }
    navigate("/checkout");
  };

  const inCart = new Set(cart.items.map((item) => item.productId));
  const others = suggestions.filter((item) => !inCart.has(item._id)).slice(0, 4);
  const toFree = config.freeShippingThreshold - (cart.totals.itemsTotal - cart.totals.couponDiscount);

  return (
    <main className="cart-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          Cart
        </p>

        <div className="cart-head">
          <h1>
            My Cart <span>({count} items)</span>
          </h1>
          <Link className="text-link" to="/">
            ‹ Continue Shopping
          </Link>
        </div>

        <div className="cart-layout">
          <section className="cart-list">
            {cart.items.length === 0 ? (
              <p className="empty">
                Your cart is empty. <Link to="/c/deals">Browse today’s deals</Link>.
              </p>
            ) : (
              cart.items.map((item) => (
                <article className="cart-item" key={item.productId}>
                  <Link className="cart-item__photo" to={`/product/${item.productId}`}>
                    <Shot src={item.image} alt={item.title} />
                  </Link>
                  <div className="cart-item__info">
                    <h2>
                      <Link to={`/product/${item.productId}`}>{item.title}</Link>
                    </h2>
                    <p>{item.seller?.storeName ? `Sold by ${item.seller.storeName}` : item.brand}</p>
                    {item.issue === "out_of_stock" ? (
                      <p className="stock stock--out">{item.inStock ? `Only ${item.stockLeft ?? item.maxPerOrder} left. Lower the quantity to check out.` : "Out of stock. Remove it to check out."}</p>
                    ) : item.issue === "price_changed" ? (
                      <p className="stock stock--low">
                        Price changed from {formatInr(item.previousPrice)} to {formatInr(item.sellingPrice)}.
                      </p>
                    ) : item.stockLeft ? (
                      <p className="stock stock--low">Only {item.stockLeft} left</p>
                    ) : (
                      <p className="stock stock--ok">In stock</p>
                    )}
                    <div className="qty" aria-label={`Quantity for ${item.title}`}>
                      <button type="button" onClick={() => setQty(item.productId, item.quantity - 1)} aria-label="Decrease quantity" disabled={item.quantity <= 1}>
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => setQty(item.productId, item.quantity + 1)} aria-label="Increase quantity" disabled={item.quantity >= item.maxPerOrder}>
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-item__price">
                    <strong>{formatInr(item.lineTotal)}</strong>
                    {item.mrp > item.sellingPrice ? (
                      <>
                        <s>{formatInr(item.mrp * item.quantity)}</s>
                        <em>{item.discountPercent}% OFF</em>
                      </>
                    ) : null}
                    <div className="cart-item__links">
                      <button type="button" onClick={() => saveForLater(item)}>
                        Save for Later
                      </button>
                      <span>|</span>
                      <button type="button" onClick={() => removeFromCart(item.productId)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>

          <OrderSummary cart={cart} count={count}>
            {cart.items.length && cart.totals.shipping && toFree > 0 ? <p className="hint">Add {formatInr(toFree)} more for free delivery.</p> : null}
            <button className="btn btn--block" type="button" onClick={checkout} disabled={!cart.items.length}>
              {signedIn ? "Proceed to Checkout" : "Log in to Checkout"}
              <Icon name="arrow" />
            </button>
            <CouponBox />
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
              <small>Payments are handled by Razorpay and PhonePe. We never see your card details.</small>
            </div>
          </OrderSummary>
        </div>

        {others.length ? (
          <section className="also">
            <div className="section-head">
              <h2>You May Also Like</h2>
              <Link className="text-link" to="/c/deals">
                View All <Icon name="arrow" />
              </Link>
            </div>
            <div className="also__grid">
              {others.map((item) => (
                <ProductCard key={item._id} product={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <section className="perks" aria-label="Shopping benefits">
        <div className="container perks__grid">
          {PERKS.map((perk) => (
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
