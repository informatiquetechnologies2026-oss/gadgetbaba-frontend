import { useNavigate } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import Icon from "../ui/Icons";
import Shot from "../ui/Shot";
import Stars from "../ui/Stars";

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const wished = wishlist.includes(product.id);

  return (
    <article className="also-card">
      <button
        className={`wish ${wished ? "is-on" : ""}`}
        type="button"
        aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
        onClick={() => toggleWishlist(product.id)}
      >
        <Icon name="heart" />
      </button>
      <button className="also-card__open" type="button" onClick={() => navigate(`/product/${product.id}`)}>
        <div className="also-card__photo">
          <Shot src={product.image} alt={product.name} />
        </div>
        <h3>{product.name}</h3>
      </button>
      <p className="rating">
        <Stars value={product.rating} />
        <span>{product.rating}</span>
      </p>
      <p className="price">
        <strong>{formatInr(product.price)}</strong>
        <s>{formatInr(product.mrp)}</s>
      </p>
      <span className="also-card__off">{product.off}% OFF</span>
      <button
        className="btn btn--block"
        type="button"
        onClick={() =>
          addToCart({
            id: product.id,
            name: product.name,
            detail: product.brand,
            price: product.price,
            mrp: product.mrp,
            off: product.off,
            image: product.image,
          })
        }
      >
        Add to Cart
      </button>
    </article>
  );
}
