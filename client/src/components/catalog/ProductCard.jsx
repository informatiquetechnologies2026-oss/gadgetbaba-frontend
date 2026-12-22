import { Link } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import { compact, discountOf, stockText } from "../../utils/shop";
import Icon from "../ui/Icons";
import Shot from "../ui/Shot";
import Stars from "../ui/Stars";

// One product from GET /products, /home or /wishlist.
export default function ProductCard({ product }) {
  const { wishlist, toggleWishlist, addToCart, config } = useStore();
  const wished = wishlist.includes(product._id);
  const stock = stockText(product, config.maxOrderQtyPerItem);
  const out = stock.tone === "out";
  const off = discountOf(product);

  return (
    <article className="also-card">
      <button
        className={`wish ${wished ? "is-on" : ""}`}
        type="button"
        aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
        aria-pressed={wished}
        onClick={() => toggleWishlist(product)}
      >
        <Icon name="heart" />
      </button>
      <Link className="also-card__open" to={`/product/${product._id}`}>
        <div className="also-card__photo">
          <Shot src={product.image} alt={product.title} />
        </div>
        <h3>{product.title}</h3>
      </Link>
      {product.ratingCount ? (
        <p className="rating">
          <Stars value={product.rating} />
          <span>
            {product.rating} ({compact(product.ratingCount)})
          </span>
        </p>
      ) : null}
      <p className="price">
        <strong>{formatInr(product.sellingPrice)}</strong>
        {off ? <s>{formatInr(product.mrp)}</s> : null}
      </p>
      {off ? <span className="also-card__off">{off}% OFF</span> : null}
      {stock.tone !== "ok" ? <p className={`stock-note stock-note--${stock.tone}`}>{stock.text}</p> : null}
      <button className="btn btn--block" type="button" disabled={out} onClick={() => addToCart(product)}>
        {out ? "Out of stock" : "Add to Cart"}
      </button>
    </article>
  );
}
