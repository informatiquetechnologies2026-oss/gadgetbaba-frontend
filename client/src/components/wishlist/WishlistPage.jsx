import { Link } from "react-router-dom";
import { api } from "../../api/shop";
import { useStore } from "../../context/StoreContext";
import { useApi } from "../../hooks/useApi";
import { formatInr } from "../../utils/currency";
import { discountOf, stockText } from "../../utils/shop";
import Shot from "../ui/Shot";

// GET /wishlist when signed in; the browser list for a guest (moved to the account at login).
export default function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart, signedIn, guestWishItems, config } = useStore();
  const server = useApi(() => api.wishlist(), `wish-${wishlist.join(",")}`, { enabled: signedIn });
  const items = (signedIn ? server.data || [] : guestWishItems()).filter((item) => wishlist.includes(item._id));

  const moveToCart = async (product) => {
    if (await addToCart(product)) toggleWishlist(product);
  };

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
        {!signedIn && wishlist.length ? <p className="hint">Log in to keep your wishlist on every device.</p> : null}
        {signedIn && server.loading && !server.data ? <p className="hint">Loading…</p> : null}
        {wishlist.length === 0 ? (
          <p className="shop-empty">Your wishlist is empty. Tap the heart on a product to save it here.</p>
        ) : (
          <div className="cart-list">
            {items.map((product) => {
              const stock = stockText(product, config.maxOrderQtyPerItem);
              const off = discountOf(product);
              return (
                <article className="cart-item" key={product._id}>
                  <Link className="cart-item__photo" to={`/product/${product._id}`}>
                    <Shot src={product.image} alt={product.title} />
                  </Link>
                  <div className="cart-item__info">
                    <h2>
                      <Link to={`/product/${product._id}`}>{product.title}</Link>
                    </h2>
                    <p>{product.brand}</p>
                    <p className={`stock stock--${stock.tone}`}>{stock.text}</p>
                  </div>
                  <div className="cart-item__price">
                    <strong>{formatInr(product.sellingPrice)}</strong>
                    {off ? (
                      <>
                        <s>{formatInr(product.mrp)}</s>
                        <em>{off}% OFF</em>
                      </>
                    ) : null}
                    <div className="cart-item__links">
                      {stock.tone !== "out" ? (
                        <>
                          <button type="button" onClick={() => moveToCart(product)}>Move to Cart</button>
                          <span>|</span>
                        </>
                      ) : null}
                      <button type="button" onClick={() => toggleWishlist(product)}>Remove</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
