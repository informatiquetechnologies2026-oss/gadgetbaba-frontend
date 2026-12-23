import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { formatInr } from "../../utils/currency";
import { compact, discountOf } from "../../utils/shop";
import Icon from "../ui/Icons";
import Stars from "../ui/Stars";
import Shot from "../ui/Shot";

// Counts down to midnight, when the day's deals change.
function useCountdown() {
  const untilMidnight = () => {
    const end = new Date();
    end.setHours(24, 0, 0, 0);
    return Math.max(0, Math.floor((end - Date.now()) / 1000));
  };
  const [left, setLeft] = useState(untilMidnight);
  useEffect(() => {
    const timer = window.setInterval(() => setLeft(untilMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return [
    { value: String(Math.floor(left / 3600)).padStart(2, "0"), label: "Hours" },
    { value: String(Math.floor((left % 3600) / 60)).padStart(2, "0"), label: "Minutes" },
    { value: String(left % 60).padStart(2, "0"), label: "Seconds" },
  ];
}

// GET /home: deals, best sellers and new arrivals.
export default function DealOfTheDay() {
  const parts = useCountdown();
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const { data, loading, error } = useApi(() => api.home(), "home");
  // The live API names these featuredDeals and newestArrivals; the spec and the demo use deals and newArrivals.
  const deals = (data?.deals || data?.featuredDeals || []).slice(0, 5);

  return (
    <>
      <section className="section" id="deals">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>
                <Icon name="bolt" className="icon icon--bolt" />
                Deal of the Day
              </h2>
              <p>Limited time. Unbeatable prices!</p>
            </div>
            <div className="timer" aria-label="Offer ends in">
              {parts.map((part) => (
                <div key={part.label}>
                  <strong>{part.value}</strong>
                  <span>{part.label}</span>
                </div>
              ))}
            </div>
            <Link className="text-link" to="/c/deals">
              View All Deals <Icon name="arrow" />
            </Link>
          </div>

          {loading && !data ? <p className="empty">Loading deals…</p> : null}
          {error ? <p className="empty">{error}</p> : null}
          <div className="deal-grid">
            {deals.map((deal) => {
              const wished = wishlist.includes(deal._id);
              return (
                <article className="deal" key={deal._id}>
                  <span className="off">{discountOf(deal)}% OFF</span>
                  <button className={`wish ${wished ? "is-on" : ""}`} type="button" aria-label={wished ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={wished} onClick={() => toggleWishlist(deal)}>
                    <Icon name="heart" />
                  </button>
                  <Link className="deal__open" to={`/product/${deal._id}`}>
                    <div className="deal__art">
                      <Shot src={deal.image} alt={deal.title} />
                    </div>
                    <h3>{deal.title}</h3>
                  </Link>
                  {deal.ratingCount ? (
                    <p className="rating">
                      <Stars value={deal.rating} />
                      <span>
                        {deal.rating} ({compact(deal.ratingCount)})
                      </span>
                    </p>
                  ) : null}
                  <p className="price">
                    <strong>{formatInr(deal.sellingPrice)}</strong>
                    <s>{formatInr(deal.mrp)}</s>
                  </p>
                  <button className="btn btn--block" type="button" onClick={() => addToCart(deal)}>
                    Add to Cart
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>
      <ProductRow title="Best Sellers" items={data?.bestSellers} />
      <ProductRow title="New Arrivals" items={data?.newArrivals || data?.newestArrivals} />
    </>
  );
}

function ProductRow({ title, items }) {
  const { addToCart } = useStore();
  if (!items?.length) return null;
  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <h2>{title}</h2>
        </div>
        <div className="deal-grid">
          {items.slice(0, 5).map((item) => (
            <article className="deal" key={item._id}>
              {discountOf(item) ? <span className="off">{discountOf(item)}% OFF</span> : null}
              <Link className="deal__open" to={`/product/${item._id}`}>
                <div className="deal__art">
                  <Shot src={item.image} alt={item.title} />
                </div>
                <h3>{item.title}</h3>
              </Link>
              <p className="price">
                <strong>{formatInr(item.sellingPrice)}</strong>
                {discountOf(item) ? <s>{formatInr(item.mrp)}</s> : null}
              </p>
              <button className="btn btn--block" type="button" disabled={!item.inStock} onClick={() => addToCart(item)}>
                {item.inStock ? "Add to Cart" : "Out of stock"}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
