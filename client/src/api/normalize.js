// The live API (informatiquetechnologies.com) answers some routes in a different shape
// from customer-api.json and the in-browser mock. These functions turn both into the one
// shape the pages use, so a page never has to know which backend it talks to.

const PAID = ["paid", "refunded", "partially_refunded"];

// /auth/me says emailVerified; PUT /me/profile says isEmailVerified.
export function normalizeUser(user) {
  if (!user || typeof user !== "object") return user;
  return {
    ...user,
    emailVerified: user.emailVerified ?? user.isEmailVerified ?? false,
    phoneVerified: user.phoneVerified ?? user.isPhoneVerified ?? false,
  };
}

// GET /wishlist: a list in the spec, { products: [...] } live.
export function normalizeWishlist(data) {
  if (Array.isArray(data)) return data;
  return data?.products || [];
}

// POST /me/addresses: the new address in the spec, the whole list live.
// The newest entry is the one just added.
export function newestAddress(data) {
  if (!Array.isArray(data)) return data;
  return [...data].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0] || null;
}

// Cart lines: the live API names the old price priceSnapshot and the stock availableStock.
export function normalizeCart(cart) {
  if (!cart || !Array.isArray(cart.items)) return cart;
  return {
    ...cart,
    items: cart.items.map((item) => ({
      ...item,
      previousPrice: item.previousPrice ?? (item.priceChanged ? item.priceSnapshot : undefined),
      stockLeft: item.stockLeft ?? item.availableStock,
    })),
  };
}

function overallStatus(order, subs, holdOpen) {
  if (!PAID.includes(order.paymentStatus)) return holdOpen ? "payment_pending" : "payment_expired";
  if (order.overallStatus && order.overallStatus !== "active") return order.overallStatus;
  const states = subs.map((sub) => sub.orderStatus || sub.status).filter(Boolean);
  if (!states.length) return "active";
  if (states.every((state) => state === "cancelled")) return "cancelled";
  if (states.includes("return_requested")) return "return_requested";
  if (states.every((state) => state === "returned")) return "returned";
  if (states.every((state) => ["delivered", "returned", "cancelled"].includes(state))) return "delivered";
  return "active";
}

// Orders: the live API has subTotal / discountAmount / shippingCharges / stockHoldExpiresAt,
// no overall status on the detail, and keeps unpaid items in reservedItems (sub-orders are
// only made once the payment is confirmed).
export function normalizeOrder(order) {
  if (!order || typeof order !== "object" || !("subTotal" in order)) return order;
  const subs = Array.isArray(order.subOrders) ? order.subOrders.filter((sub) => sub && typeof sub === "object") : [];
  const holdEnds = order.holdExpiresAt || order.stockHoldExpiresAt;
  const holdOpen = !order.stockReleased && Boolean(holdEnds) && Date.now() < new Date(holdEnds).getTime();
  const status = order.status || overallStatus(order, subs, holdOpen);
  const reserved = order.reservedItems || [];
  return {
    ...order,
    status,
    payment: order.payment || { gateway: order.paymentGateway, status: order.paymentStatus },
    itemsTotal: order.itemsTotal ?? order.subTotal,
    couponDiscount: order.couponDiscount ?? order.discountAmount,
    shipping: order.shipping ?? order.shippingCharges,
    holdExpiresAt: holdEnds,
    canRetryPayment: order.canRetryPayment ?? status === "payment_pending",
    subOrders: subs,
    returns: order.returns || [],
    pendingItems: subs.length ? [] : reserved,
    items: order.items || (subs.length ? subs.flatMap((sub) => sub.items || []) : reserved),
  };
}

// GET /orders/track: overallStatus instead of status.
export function normalizeTrack(data) {
  if (!data || data.status) return data;
  return { ...data, status: data.overallStatus, subOrders: data.subOrders || [] };
}

// Payment start (checkout or retry): PhonePe's address is at the top level live.
export function normalizePaymentStart(start) {
  if (!start || start.paymentGateway !== "phonepe") return start;
  const redirectUrl = start.phonepe?.redirectUrl || start.redirectUrl;
  return { ...start, phonepe: { ...(start.phonepe || {}), redirectUrl } };
}

// Products: the live API sends images: [url] (or [{ url }]), stock and ratingAverage.
// The pages read image, inStock and rating; stockText reads stock when it is there.
export function normalizeProduct(product) {
  if (!product || typeof product !== "object") return product;
  const images = Array.isArray(product.images) ? product.images.map((item) => (typeof item === "string" ? item : item?.url)).filter(Boolean) : product.images;
  const stock = typeof product.stock === "number" ? product.stock : null;
  return {
    ...product,
    images,
    image: product.image || images?.[0] || "",
    // Live sends stock and ratingAverage; the pages read inStock, maxPerOrder and rating.
    inStock: product.inStock ?? (stock === null ? undefined : stock > 0),
    rating: product.rating ?? product.ratingAverage,
  };
}

export const normalizeProducts = (rows) => (Array.isArray(rows) ? rows.map(normalizeProduct) : rows);

// GET /home: every list of products in the feed (deals, newArrivals, bestSellers…).
export function normalizeHome(data) {
  if (!data || typeof data !== "object") return data;
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, normalizeProducts(value)]));
}
