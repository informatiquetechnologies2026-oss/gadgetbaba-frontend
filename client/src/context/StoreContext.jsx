import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { seedAddresses, seedOrders } from "../data/account";
import { initialCart } from "../data/cart";
import { cartTotals } from "../utils/pricing";
import { stockOf } from "../data/catalog";
import { activeReferral, COMMISSION_PERCENT } from "../utils/affiliate";

// v2 adds returns, referral tracking and email verification to the demo data.
const STORAGE_KEY = "gadgetbaba-customer-v2";
const StoreContext = createContext(null);

function readSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function todayLabel() {
  return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function initialStore() {
  const saved = readSaved();
  return {
    cart: saved && Array.isArray(saved.cart) ? saved.cart : initialCart,
    wishlist: saved && Array.isArray(saved.wishlist) ? saved.wishlist : [],
    user: saved ? saved.user || null : null,
    addresses: saved && Array.isArray(saved.addresses) ? saved.addresses : seedAddresses,
    orders: saved && Array.isArray(saved.orders) ? saved.orders : seedOrders,
    affiliate: saved ? saved.affiliate || null : null,
    couponCode: saved?.couponCode || "",
  };
}

export function StoreProvider({ children }) {
  const starting = initialStore();
  const [cart, setCart] = useState(starting.cart);
  const [wishlist, setWishlist] = useState(starting.wishlist);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");
  const [user, setUser] = useState(starting.user);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authNext, setAuthNext] = useState("");
  const [addresses, setAddresses] = useState(starting.addresses);
  const [orders, setOrders] = useState(starting.orders);
  const [affiliate, setAffiliate] = useState(starting.affiliate);
  const [couponCode, setCouponCode] = useState(starting.couponCode);

  const notify = (message) => {
    setToast(message);
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setToast(""), 1800);
  };

  useEffect(() => {
    const snapshot = { cart, wishlist, user, addresses, orders, affiliate, couponCode };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      /* demo store still works for this visit */
    }
  }, [cart, wishlist, user, addresses, orders, affiliate, couponCode]);

  // Stock is checked here so every "Add to cart" button respects it. With the API,
  // POST /cart/items answers 409 OUT_OF_STOCK instead.
  const addToCart = (product) => {
    const stock = stockOf(product.id);
    const inCart = cart.find((item) => item.id === product.id)?.qty || 0;
    if (stock !== null && stock <= 0) {
      notify(`${product.name} is out of stock`);
      return false;
    }
    if (stock !== null && inCart + 1 > stock) {
      notify(`Only ${stock} left. They are all in your cart.`);
      return false;
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) => (item.id === product.id ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...current, { ...product, qty: 1 }];
    });
    notify(`${product.name} added to cart`);
    return true;
  };

  const removeFromCart = (id) => {
    setCart((current) => current.filter((item) => item.id !== id));
    notify("Removed from cart");
  };

  const setQty = (id, qty) => {
    const stock = stockOf(id);
    if (stock !== null && qty > stock) {
      notify(`Only ${stock} left`);
      return;
    }
    setCart((current) =>
      current.map((item) => (item.id === id ? { ...item, qty: Math.max(1, qty) } : item))
    );
  };

  const saveForLater = (id) => {
    setWishlist((current) => (current.includes(id) ? current : [...current, id]));
    setCart((current) => current.filter((item) => item.id !== id));
    notify("Saved for later");
  };

  const openAuth = (mode = "login", next = "") => {
    setAuthMode(mode);
    setAuthNext(next);
    setAuthOpen(true);
  };

  const closeAuth = () => setAuthOpen(false);

  const login = (nextUser) => {
    setUser(nextUser);
    setAuthOpen(false);
    const dest = authNext;
    setAuthNext("");
    notify(`Welcome, ${nextUser.name}`);
    return dest;
  };

  const logout = () => {
    setUser(null);
    notify("Logged out");
  };

  const updateUser = (patch) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
    notify("Profile saved");
  };

  const toggleWishlist = (id) => {
    setWishlist((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const addAddress = (address) => {
    const next = { ...address, id: `addr-${Date.now()}` };
    setAddresses((current) => [...current, next]);
    notify("Address saved");
    return next;
  };

  const removeAddress = (id) => {
    setAddresses((current) => current.filter((item) => item.id !== id));
    notify("Address removed");
  };

  const applyCoupon = (code, subtotal) => {
    const quote = cartTotals([{ price: subtotal, mrp: subtotal, qty: 1 }], code);
    if (!quote.coupon.ok) {
      notify(quote.coupon.message);
      return quote.coupon;
    }
    setCouponCode(quote.coupon.code);
    notify(quote.coupon.message);
    return quote.coupon;
  };

  const clearCoupon = () => setCouponCode("");

  // An affiliate does not earn on their own purchases.
  const referralFor = (buyer) => {
    const ref = activeReferral();
    if (!ref) return "";
    if (affiliate && affiliate.code === ref.code && affiliate.owner === buyer?.identity) return "";
    return ref.code;
  };

  const placeOrder = ({ address, payment }) => {
    if (!cart.length || !address) return null;
    const totals = cartTotals(cart, couponCode);
    const referral = referralFor(user);
    const order = {
      id: `GB${Date.now().toString().slice(-8)}`,
      placedOn: todayLabel(),
      status: "placed",
      payment,
      couponCode: totals.discount ? couponCode : "",
      subtotal: totals.subtotal,
      savings: totals.savings,
      discount: totals.discount,
      total: totals.total,
      referral,
      address,
      items: cart.map((item) => ({
        id: item.id,
        name: item.name,
        detail: item.detail || "",
        price: item.price,
        mrp: item.mrp,
        qty: item.qty,
        image: item.image,
      })),
    };
    setOrders((current) => [order, ...current]);
    setCart([]);
    setCouponCode("");
    notify("Order placed");
    return order;
  };

  const cancelOrder = (id) => {
    setOrders((current) =>
      current.map((order) => (order.id === id ? { ...order, status: "cancel_requested" } : order))
    );
    notify("Cancellation requested");
  };

  // POST /orders/:orderId/returns. GadgetBaba approves it in the admin Returns desk.
  const requestReturn = (id, { itemIds, reason, comments }) => {
    const order = orders.find((entry) => entry.id === id);
    if (!order || order.status !== "delivered") return "Only delivered orders can be returned.";
    if (!itemIds.length) return "Choose at least one item to return.";
    if (!reason) return "Choose a reason.";
    const refundAmount = order.items.filter((item) => itemIds.includes(item.id)).reduce((sum, item) => sum + item.price * item.qty, 0);
    setOrders((current) =>
      current.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              status: "return_requested",
              returnRequest: {
                id: `RT-${Date.now().toString().slice(-6)}`,
                itemIds,
                reason,
                comments: comments.trim(),
                status: "requested",
                requestedOn: todayLabel(),
                refundAmount,
              },
            }
          : entry
      )
    );
    notify("Return requested");
    return "";
  };

  // POST /auth/email/verify with the code or link from the email.
  const verifyEmail = () => {
    setUser((current) => (current ? { ...current, emailVerified: true } : current));
    notify("Email verified");
  };

  const joinAffiliate = () => {
    if (!user) return false;
    const slug = user.name.replace(/[^a-z]/gi, "").slice(0, 6).toUpperCase() || "BABA";
    setAffiliate({ code: `GB${slug}`, joinedOn: todayLabel(), commission: COMMISSION_PERCENT, owner: user.identity });
    notify("You are in the affiliate program");
    return true;
  };

  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const value = useMemo(
    () => ({
      cart,
      wishlist,
      query,
      setQuery,
      toast,
      count,
      total,
      addToCart,
      removeFromCart,
      setQty,
      saveForLater,
      toggleWishlist,
      notify,
      user,
      authOpen,
      authMode,
      authNext,
      setAuthMode,
      openAuth,
      closeAuth,
      login,
      logout,
      updateUser,
      addresses,
      addAddress,
      removeAddress,
      orders,
      placeOrder,
      cancelOrder,
      requestReturn,
      verifyEmail,
      couponCode,
      applyCoupon,
      clearCoupon,
      affiliate,
      joinAffiliate,
    }),
    [cart, wishlist, query, toast, count, total, user, authOpen, authMode, authNext, addresses, orders, couponCode, affiliate]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      {toast ? <div className="toast">{toast}</div> : null}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used within StoreProvider");
  return context;
}
