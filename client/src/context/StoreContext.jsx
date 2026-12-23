import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "../api/shop";
import { onUnauthorized, session } from "../api/client";
import { cardOf } from "../utils/shop";

// The signed-in customer, catalog settings, cart and wishlist.
// Signed in: the cart and wishlist live on the server (GET /cart, GET /wishlist).
// Guest: they live in this browser and move to the server at login (POST /cart/merge).
const GUEST_CART = "gadgetbaba-guest-cart";
const GUEST_WISH = "gadgetbaba-guest-wishlist";
const StoreContext = createContext(null);

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};
const write = (key, value) => {
  try {
    if (value.length) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    /* the cart still works for this visit */
  }
};

const DEFAULT_CONFIG = { flatShippingRate: 49, freeShippingThreshold: 499, enabledGateways: ["razorpay", "phonepe"], returnWindowDays: 7, maxOrderQtyPerItem: 5 };
const emptyCart = { items: [], itemCount: 0, couponCode: "", couponIssue: "", totals: { itemsTotal: 0, mrpTotal: 0, savings: 0, couponDiscount: 0, shipping: 0, grandTotal: 0 } };

// The guest cart in the same shape as GET /cart, so one cart page serves both.
function guestCartView(lines, config) {
  const items = lines.map(({ product, quantity }) => ({
    _id: product._id, productId: product._id, title: product.title, image: product.image, brand: product.brand, seller: product.seller, sellingPrice: product.sellingPrice,
    mrp: product.mrp, discountPercent: product.discountPercent, quantity, maxPerOrder: product.maxPerOrder, inStock: product.inStock, stockLeft: null,
    lineTotal: product.sellingPrice * quantity, issue: null,
  }));
  const itemsTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const mrpTotal = items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = !count || itemsTotal >= config.freeShippingThreshold ? 0 : config.flatShippingRate;
  return { items, itemCount: count, couponCode: "", couponIssue: "", totals: { itemsTotal, mrpTotal, savings: mrpTotal - itemsTotal, couponDiscount: 0, shipping, grandTotal: itemsTotal + shipping } };
}

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => session.get().user || null);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [categories, setCategories] = useState([]);
  const [serverCart, setServerCart] = useState(emptyCart);
  const [guestLines, setGuestLines] = useState(() => read(GUEST_CART));
  const [wishlist, setWishlist] = useState(() => (session.get().user ? [] : read(GUEST_WISH).map((item) => item._id)));
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authNext, setAuthNext] = useState("");
  const timer = useRef(null);

  const notify = useCallback((text, tone = "good") => {
    setToast({ text, tone });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), tone === "bad" ? 4000 : 2200);
  }, []);

  // Runs a call, shows its message or error, and returns the envelope or null.
  const run = useCallback(
    async (promise, successText) => {
      try {
        const result = await promise;
        if (successText !== false) notify(successText || result?.message || "Done");
        return result || {};
      } catch (error) {
        notify(error.message || "Something went wrong", "bad");
        return null;
      }
    },
    [notify]
  );

  const reloadCart = useCallback(async () => {
    if (!session.get().accessToken) return;
    try {
      const { data } = await api.cart();
      setServerCart(data || emptyCart);
    } catch {
      /* keep what we have */
    }
  }, []);

  const reloadWishlist = useCallback(async () => {
    if (!session.get().accessToken) return;
    try {
      const { data } = await api.wishlist();
      setWishlist((data || []).map((item) => item._id));
    } catch {
      /* keep what we have */
    }
  }, []);

  const endSession = useCallback(() => {
    session.set(null);
    setUser(null);
    setServerCart(emptyCart);
    setWishlist(read(GUEST_WISH).map((item) => item._id));
  }, []);

  useEffect(() => {
    onUnauthorized(endSession);
    api.config().then(({ data }) => data && setConfig({ ...DEFAULT_CONFIG, ...data })).catch(() => {});
    api.categories().then(({ data }) => setCategories(data || [])).catch(() => {});
    if (session.get().accessToken) {
      api.me().then(({ data }) => {
        if (data?.roleType !== "customer") {
          endSession();
          return;
        }
        session.set({ ...session.get(), user: data });
        setUser(data);
      }).catch(() => {});
      reloadCart();
      reloadWishlist();
    }
  }, [endSession, reloadCart, reloadWishlist]);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.me();
      session.set({ ...session.get(), user: data });
      setUser(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  // Profile replies do not carry the affiliate details, so keep the ones already loaded.
  const keepUser = useCallback((next) => {
    setUser((current) => {
      const merged = next && current && next.affiliate === undefined ? { ...next, affiliate: current.affiliate } : next;
      session.set({ ...session.get(), user: merged });
      return merged;
    });
  }, []);

  // Accepts the reply of POST /auth/login or /auth/otp/verify (login, register).
  // Moves the guest cart and wishlist to the account, then returns where to go next.
  const signIn = useCallback(
    async (data) => {
      if (!data?.accessToken) throw new Error("The server did not return a session.");
      if (data.user && data.user.roleType !== "customer") {
        throw new Error("This is a seller or staff login. Use the seller or admin panel instead.");
      }
      session.set({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
      setUser(data.user);
      const lines = read(GUEST_CART);
      const wished = read(GUEST_WISH);
      try {
        if (lines.length) {
          const merged = await api.mergeCart(lines.map(({ product, quantity }) => ({ productId: product._id, quantity })));
          setServerCart(merged.data || emptyCart);
          if (merged.data?.dropped?.length) notify(merged.message, "bad");
        } else await reloadCart();
        await Promise.all(wished.map((item) => api.addToWishlist(item._id).catch(() => null)));
      } catch {
        await reloadCart();
      }
      write(GUEST_CART, []);
      write(GUEST_WISH, []);
      setGuestLines([]);
      await Promise.all([reloadWishlist(), refreshUser()]);
      setAuthOpen(false);
      const dest = authNext;
      setAuthNext("");
      return dest;
    },
    [authNext, notify, refreshUser, reloadCart, reloadWishlist]
  );

  const logout = useCallback(async () => {
    const { refreshToken } = session.get();
    try {
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      /* the local session ends either way */
    }
    endSession();
    notify("Logged out");
  }, [endSession, notify]);

  const signedIn = Boolean(user);
  const cart = signedIn ? serverCart : guestCartView(guestLines, config);

  const setGuest = (next) => {
    setGuestLines(next);
    write(GUEST_CART, next);
  };

  // POST /cart/items, or the guest cart. Returns true when the item went in.
  const addToCart = async (product, quantity = 1) => {
    if (signedIn) {
      const result = await run(api.addToCart(product._id, quantity), `${product.title} added to cart`);
      if (result?.data) setServerCart(result.data);
      return Boolean(result);
    }
    if (product.inStock === false) {
      notify(`${product.title} is out of stock`, "bad");
      return false;
    }
    const line = guestLines.find((item) => item.product._id === product._id);
    const next = (line?.quantity || 0) + quantity;
    const max = Math.min(product.maxPerOrder ?? config.maxOrderQtyPerItem, config.maxOrderQtyPerItem);
    if (next > max) {
      notify(max < config.maxOrderQtyPerItem ? `Only ${max} left. They are all in your cart.` : `You can buy at most ${max} of one item`, "bad");
      return false;
    }
    setGuest(line ? guestLines.map((item) => (item === line ? { ...item, quantity: next } : item)) : [...guestLines, { product: cardOf(product), quantity }]);
    notify(`${product.title} added to cart`);
    return true;
  };

  // PATCH /cart/items/:productId (0 removes it).
  const setQty = async (productId, quantity) => {
    if (signedIn) {
      const result = await run(api.setCartQty(productId, quantity), false);
      if (result?.data) setServerCart(result.data);
      return;
    }
    const line = guestLines.find((item) => item.product._id === productId);
    if (!line) return;
    const max = Math.min(line.product.maxPerOrder ?? config.maxOrderQtyPerItem, config.maxOrderQtyPerItem);
    if (quantity > max) {
      notify(`You can buy at most ${max} of this item`, "bad");
      return;
    }
    setGuest(quantity <= 0 ? guestLines.filter((item) => item !== line) : guestLines.map((item) => (item === line ? { ...item, quantity } : item)));
  };

  const removeFromCart = async (productId) => {
    if (signedIn) {
      const result = await run(api.removeFromCart(productId), "Removed from cart");
      if (result?.data) setServerCart(result.data);
      return;
    }
    setGuest(guestLines.filter((item) => item.product._id !== productId));
    notify("Removed from cart");
  };

  const toggleWishlist = async (product) => {
    const wished = wishlist.includes(product._id);
    if (signedIn) {
      const result = await run(wished ? api.removeFromWishlist(product._id) : api.addToWishlist(product._id), wished ? "Removed from wishlist" : "Saved to wishlist");
      if (result?.data?.productIds) setWishlist(result.data.productIds);
      return;
    }
    const saved = read(GUEST_WISH);
    const next = wished ? saved.filter((item) => item._id !== product._id) : [...saved, cardOf(product)];
    write(GUEST_WISH, next);
    setWishlist(next.map((item) => item._id));
    notify(wished ? "Removed from wishlist" : "Saved to wishlist");
  };

  const saveForLater = async (item) => {
    if (!wishlist.includes(item.productId)) await toggleWishlist({ ...item, _id: item.productId });
    await removeFromCart(item.productId);
  };

  // POST /cart/coupon. Coupons need a login because the cart is checked on the server.
  const applyCoupon = async (code) => {
    if (!signedIn) {
      openAuth("login", "/cart");
      return { ok: false, message: "Log in to use a coupon." };
    }
    try {
      const result = await api.applyCoupon(code);
      setServerCart(result.data);
      return { ok: true, message: result.message };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  const clearCoupon = async () => {
    const result = await run(api.removeCoupon());
    if (result?.data) setServerCart(result.data);
  };

  const guestWishItems = () => read(GUEST_WISH);

  const openAuth = (mode = "login", next = "") => {
    setAuthMode(mode);
    setAuthNext(next);
    setAuthOpen(true);
  };
  const closeAuth = useCallback(() => setAuthOpen(false), []);

  const value = {
    user, signedIn, setUser: keepUser, refreshUser, signIn, logout,
    config, categories,
    cart, count: cart.itemCount, setCart: setServerCart, reloadCart, addToCart, setQty, removeFromCart, saveForLater, applyCoupon, clearCoupon,
    wishlist, toggleWishlist, guestWishItems,
    query, setQuery, notify, run,
    authOpen, authMode, authNext, setAuthMode, openAuth, closeAuth,
  };

  return (
    <StoreContext.Provider value={value}>
      {children}
      {toast ? <div className={`toast ${toast.tone === "bad" ? "toast--bad" : ""}`} role="status">{toast.text}</div> : null}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used within StoreProvider");
  return context;
}

// Finds a category (or sub-category) in the GET /categories tree by its slug.
export function findCategory(categories, slug) {
  for (const root of categories) {
    if (root.slug === slug) return { category: root, parent: null };
    const child = (root.children || []).find((item) => item.slug === slug);
    if (child) return { category: child, parent: root };
  }
  return null;
}
