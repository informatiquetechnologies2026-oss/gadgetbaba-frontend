import { Link } from "react-router-dom";
import { findCatalogItem } from "../../data/catalog";
import { useStore } from "../../context/StoreContext";
import { formatInr } from "../../utils/currency";
import Shot from "../ui/Shot";

export default function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const items = wishlist.map((id) => ({ id, product: findCatalogItem(id) }));

  return (
    <main className="shop-page">
      <div className="container">
        <p className="crumbs">
          <Link to="/">Home</Link>
          <span>›</span>
          Wishlist
        </p>
        <div className="cart-head">
          <h1>
            Wishlist <span>({wishlist.length})</span>
          </h1>
          <Link className="text-link" to="/c/deals">
            Continue Shopping
          </Link>
        </div>
        {items.length === 0 ? (
          <p className="shop-empty">Your wishlist is empty. Save a gadget and it will stay here.</p>
        ) : (
          <div className="cart-list">
            {items.map(({ id, product }) => (
              <article className="cart-item" key={id}>
                <div className="cart-item__photo">
                  {product ? <Shot src={product.image} alt={product.name} /> : null}
                </div>
                <div className="cart-item__info">
                  <h2>{product ? product.name : "This product is no longer listed"}</h2>
                  {product ? <p>{product.brand}</p> : null}
                </div>
                <div className="cart-item__price">
                  {product ? (
                    <>
                      <strong>{formatInr(product.price)}</strong>
                      <s>{formatInr(product.mrp)}</s>
                      <em>{product.off}% OFF</em>
                    </>
                  ) : null}
                  <div className="cart-item__links">
                    {product ? (
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            id: product.id,
                            name: product.name,
                            detail: product.brand,
                            price: product.price,
                            mrp: product.mrp,
                            off: product.off,
                            image: product.image,
                          });
                          toggleWishlist(id);
                        }}
                      >
                        Move to Cart
                      </button>
                    ) : null}
                    <button type="button" onClick={() => toggleWishlist(id)}>
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
