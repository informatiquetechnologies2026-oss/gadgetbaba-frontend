import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { affiliateLink } from "../../utils/affiliate";
import { formatInr } from "../../utils/currency";
import { compact, day, discountOf, stockText } from "../../utils/shop";
import ProductCard from "../catalog/ProductCard";
import Icon from "../ui/Icons";
import Shot from "../ui/Shot";
import Stars from "../ui/Stars";

const PERKS = [
  { icon: "truck", title: "Free delivery over ₹499" },
  { icon: "return", title: "7-day returns" },
  { icon: "shield", title: "Genuine products" },
  { icon: "lock", title: "Secure payments" },
];

// GET /products/:productId, its reviews and products from the same category.
export default function ProductPage({ productId }) {
  const navigate = useNavigate();
  const { wishlist, toggleWishlist, addToCart, notify, user, config } = useStore();
  const { data: product, loading, error } = useApi(() => api.product(productId), productId);
  const [shot, setShot] = useState(0);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState("details");

  if (loading) {
    return (
      <main className="product">
        <div className="container">
          <p className="hint">Loading product…</p>
        </div>
      </main>
    );
  }
  if (error || !product) {
    return (
      <main className="product">
        <div className="container empty">
          <p>{error || "This product is not listed."}</p>
          <button className="btn" type="button" onClick={() => navigate("/")}>
            Back to home
          </button>
        </div>
      </main>
    );
  }

  const gallery = product.images?.length ? product.images : [product.image];
  const mainImage = gallery[shot] || gallery[0];
  const off = discountOf(product);
  const wished = wishlist.includes(product._id);
  const stock = stockText(product, config.maxOrderQtyPerItem);
  const soldOut = stock.tone === "out";
  const maxQty = Math.max(1, product.maxPerOrder || 1);
  const referralCode = user?.affiliate?.referralCode;
  const shareLink = referralCode ? affiliateLink(`/product/${product._id}`, referralCode) : "";
  const [category, subCategory] = product.categoryPath || [];

  const buy = async () => {
    if (await addToCart(product, qty)) navigate("/cart");
  };
  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      notify("Link copied");
    } catch {
      notify("Select the link and copy it");
    }
  };

  return (
    <main className="product">
      <div className="container">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          {category ? (
            <>
              <Link to={`/c/${category.slug}`}>{category.name}</Link>
              <span>›</span>
            </>
          ) : null}
          {subCategory && category ? (
            <>
              <Link to={`/c/${category.slug}?sub=${subCategory.slug}`}>{subCategory.name}</Link>
              <span>›</span>
            </>
          ) : null}
          <span>{product.title}</span>
        </p>

        <section className="pdp">
          <div className="pdp__gallery">
            <div className="pdp__thumbs">
              {gallery.slice(0, 8).map((src, index) => (
                <button className={shot === index ? "is-on" : ""} type="button" key={`${src}-${index}`} onClick={() => setShot(index)} aria-label={`Show image ${index + 1}`}>
                  <Shot src={src} alt="" />
                </button>
              ))}
            </div>
            <div className="pdp__stage">
              {gallery.length > 1 ? (
                <button className="pdp__nav" type="button" aria-label="Previous image" onClick={() => setShot((index) => (index === 0 ? gallery.length - 1 : index - 1))}>
                  <Icon name="arrow" className="icon flip" />
                </button>
              ) : null}
              <Shot src={mainImage} alt={product.title} />
              {gallery.length > 1 ? (
                <button className="pdp__nav pdp__nav--next" type="button" aria-label="Next image" onClick={() => setShot((index) => (index + 1) % gallery.length)}>
                  <Icon name="arrow" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="pdp__info">
            <p className="pdp__brand">{product.brand}</p>
            <div className="pdp__title">
              <h1>{product.title}</h1>
              <button className={`wish ${wished ? "is-on" : ""}`} type="button" aria-label={wished ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={wished} onClick={() => toggleWishlist(product)}>
                <Icon name="heart" />
              </button>
            </div>
            {product.ratingCount ? (
              <p className="pdp__rate">
                <Stars value={product.rating} />
                <strong>{product.rating}</strong>
                <a href="#product-reviews">({compact(product.ratingCount)} ratings)</a>
              </p>
            ) : null}
            <p className="pdp__price">
              <strong>{formatInr(product.sellingPrice)}</strong>
              {off ? (
                <>
                  <s>{formatInr(product.mrp)}</s>
                  <em>{off}% OFF</em>
                </>
              ) : null}
            </p>
            <p className="pdp__tax">Inclusive of all taxes. {product.sellingPrice >= config.freeShippingThreshold ? "Free delivery." : `Delivery ${formatInr(config.flatShippingRate)} below ${formatInr(config.freeShippingThreshold)}.`}</p>

            <p className={`pdp__stock pdp__stock--${stock.tone}`}>
              {stock.text}
              {stock.tone === "low" ? ". Order soon." : ""}
            </p>

            {!soldOut ? (
              <div className="pdp__qty">
                <span>Quantity</span>
                <div className="qty" aria-label="Quantity">
                  <button type="button" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity" disabled={qty <= 1}>−</button>
                  <span>{qty}</span>
                  <button type="button" onClick={() => setQty((value) => Math.min(maxQty, value + 1))} aria-label="Increase quantity" disabled={qty >= maxQty}>+</button>
                </div>
              </div>
            ) : null}

            <div className="pdp__buy">
              <button className="btn btn--ghost btn--block" type="button" onClick={() => addToCart(product, qty)} disabled={soldOut}>
                <Icon name="cart" /> Add to Cart
              </button>
              <button className="btn btn--block" type="button" onClick={buy} disabled={soldOut}>
                <Icon name="bolt" /> Buy Now
              </button>
            </div>

            {product.seller?.storeName ? (
              <p className="pdp__seller">
                Sold by <strong>{product.seller.storeName}</strong> · Shipped by GadgetBaba partners
              </p>
            ) : null}

            {shareLink ? (
              <div className="pdp__share">
                <p>
                  <strong>Share and earn.</strong> You get commission when someone buys through your link.
                </p>
                <div className="copy-row">
                  <input readOnly value={shareLink} onFocus={(event) => event.target.select()} aria-label="Your product link" />
                  <button className="btn btn--line" type="button" onClick={copyShare}>Copy</button>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <ul className="pdp__perks">
          {PERKS.map((perk) => (
            <li key={perk.title}>
              <Icon name={perk.icon} />
              {perk.title}
            </li>
          ))}
        </ul>

        <div className="tabs" role="tablist">
          {[["details", "Product Details"], ["specs", "Specifications"]].map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "is-on" : ""} onClick={() => setTab(key)}>
              {text}
            </button>
          ))}
        </div>

        {tab === "details" ? (
          <section className="details details--text">
            <p>{product.description}</p>
            {product.weightGrams ? <p className="hint">Shipping weight: {product.weightGrams >= 1000 ? `${(product.weightGrams / 1000).toFixed(1)} kg` : `${product.weightGrams} g`}</p> : null}
          </section>
        ) : (
          <section className="specs">
            {(product.specifications || []).map((row) => (
              <div key={row.key}>
                <dt>{row.key}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </section>
        )}

        <Reviews product={product} />
        <Related product={product} />
      </div>
    </main>
  );
}

// GET/POST /products/:productId/reviews. Only customers with a delivered order can write one.
// The reviewer's name: name in the spec; the live API may populate the customer instead.
const reviewer = (review) => review.name || review.customerName || review.customerId?.name || review.userId?.name || "Customer";

function Reviews({ product }) {
  const { user, openAuth, run } = useStore();
  const [page, setPage] = useState(1);
  const { data, meta, loading, reload } = useApi(() => api.reviews(product._id, { page, limit: 5 }), `${product._id}-${page}`);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ rating: 5, title: "", comment: "" });
  const count = meta?.ratingCount ?? product.ratingCount ?? 0;
  const breakdown = meta?.breakdown || {};
  const written = Object.values(breakdown).reduce((sum, value) => sum + value, 0);

  const submit = async (event) => {
    event.preventDefault();
    const result = await run(api.writeReview(product._id, { rating: draft.rating, title: draft.title.trim(), comment: draft.comment.trim() }));
    if (result) {
      setOpen(false);
      setDraft({ rating: 5, title: "", comment: "" });
      setPage(1);
      reload();
    }
  };

  return (
    <section className="reviews" id="product-reviews">
      <div className="reviews__head">
        <h2>Customer Reviews</h2>
        <button className="btn btn--ghost" type="button" onClick={() => (user ? setOpen((value) => !value) : openAuth("login"))}>
          Write a Review
        </button>
      </div>
      {open ? (
        <form className="review-form" onSubmit={submit}>
          <div className="star-pick" role="radiogroup" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} type="button" role="radio" aria-checked={draft.rating === value} className={value <= draft.rating ? "is-on" : ""} onClick={() => setDraft((current) => ({ ...current, rating: value }))} aria-label={`${value} star${value > 1 ? "s" : ""}`}>
                ★
              </button>
            ))}
          </div>
          <input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Review title (optional)" aria-label="Review title" maxLength={100} />
          <textarea value={draft.comment} onChange={(event) => setDraft((current) => ({ ...current, comment: event.target.value }))} placeholder="What did you like or dislike?" aria-label="Review" maxLength={2000} />
          <p className="hint">You can review products that were delivered to you.</p>
          <button className="btn" type="submit">Submit Review</button>
        </form>
      ) : null}
      <div className="reviews__grid">
        <div className="reviews__score">
          <strong>
            {product.rating || "–"} <small>out of 5</small>
          </strong>
          <Stars value={product.rating || 0} />
          <span>{count.toLocaleString("en-IN")} ratings</span>
          {written ? (
            <ul>
              {[5, 4, 3, 2, 1].map((star) => {
                const pct = Math.round(((breakdown[star] || 0) / written) * 100);
                return (
                  <li key={star}>
                    <span>{star} ★</span>
                    <i><b style={{ width: `${pct}%` }} /></i>
                    <span>{pct}%</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
        <div className="reviews__list">
          {loading && !data ? <p className="hint">Loading reviews…</p> : null}
          {data?.length === 0 ? <p className="hint">No written reviews yet.</p> : null}
          {(data || []).map((review) => (
            <article key={review._id}>
              <header>
                <span>{reviewer(review).slice(0, 1)}</span>
                <div>
                  <strong>{reviewer(review)}</strong>
                  {review.verifiedPurchase || review.isVerifiedPurchase ? <small>Verified Purchase</small> : null}
                </div>
                <time>{day(review.createdAt)}</time>
              </header>
              <Stars value={review.rating} />
              {review.title ? <h3>{review.title}</h3> : null}
              {review.comment ? <p>{review.comment}</p> : null}
            </article>
          ))}
          {meta && meta.totalPages > 1 ? (
            <div className="form-actions">
              <button className="btn btn--line" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Newer</button>
              <button className="btn btn--line" type="button" disabled={page >= meta.totalPages} onClick={() => setPage((value) => value + 1)}>Older</button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Related({ product }) {
  const categoryId = product.categoryPath?.[0]?._id;
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!categoryId) return;
    api.products({ categoryId, limit: 6, sort: "rating" })
      .then(({ data }) => setItems(data.filter((item) => item._id !== product._id).slice(0, 5)))
      .catch(() => setItems([]));
  }, [categoryId, product._id]);
  if (!items.length) return null;
  return (
    <section className="also">
      <div className="section-head">
        <h2>You May Also Like</h2>
      </div>
      <div className="also__grid also__grid--five">
        {items.map((item) => (
          <ProductCard key={item._id} product={item} />
        ))}
      </div>
    </section>
  );
}
