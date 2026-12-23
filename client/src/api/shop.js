import { request } from "./client";
import { newestAddress, normalizeCart, normalizeHome, normalizeOrder, normalizeProduct, normalizeProducts, normalizePaymentStart, normalizeTrack, normalizeUser, normalizeWishlist } from "./normalize";

// Runs fix(data) on a reply, keeping message and meta.
const shape = (promise, fix) => promise.then((reply) => ({ ...reply, data: fix(reply.data) }));
const cartReply = (promise) => shape(promise, normalizeCart);

// GET /auth/me has no affiliate details live, so they are read from /affiliate/me
// (404 when the customer has not joined).
async function me() {
  const reply = await shape(request("GET", "/auth/me"), normalizeUser);
  const user = reply.data;
  if (user?.roleType === "customer" && user.affiliate === undefined) {
    const affiliate = await request("GET", "/affiliate/me").then((r) => r.data, () => null);
    reply.data = { ...user, affiliate };
  }
  return reply;
}

// Every customer endpoint in customer-api.json v1.0.0, in the order of the spec.
export const api = {
  // 1. Auth
  sendOtp: (body) => request("POST", "/auth/otp/send", { body }),
  verifyOtp: (body) => request("POST", "/auth/otp/verify", { body }),
  login: (identifier, password) => request("POST", "/auth/login", { body: { identifier, password } }),
  me,
  // PATCH /auth/change-password checks the current password; PUT /me/profile { password } sets one without it.
  changePassword: (currentPassword, newPassword) => request("PATCH", "/auth/change-password", { body: { currentPassword, newPassword } }),
  logout: (refreshToken) => request("POST", "/auth/logout", { body: { refreshToken } }),
  forgotPassword: (identifier) => request("POST", "/auth/forgot-password", { body: { identifier } }),
  resetPassword: (body) => request("POST", "/auth/reset-password", { body }),
  verifyEmail: (token) => request("POST", "/auth/email/verify", { body: { token } }),

  // 2. Profile and addresses
  updateProfile: (body) => shape(request("PUT", "/me/profile", { body }), normalizeUser),
  addresses: () => request("GET", "/me/addresses"),
  addAddress: (body) => shape(request("POST", "/me/addresses", { body }), newestAddress),
  updateAddress: (addressId, body) => request("PUT", `/me/addresses/${addressId}`, { body }),
  removeAddress: (addressId) => request("DELETE", `/me/addresses/${addressId}`),
  setDefaultAddress: (addressId) => request("PATCH", `/me/addresses/${addressId}/default`),

  // 3. Catalog
  config: () => request("GET", "/config/public"),
  home: () => shape(request("GET", "/home"), normalizeHome),
  categories: () => request("GET", "/categories"),
  products: (query) => shape(request("GET", "/products", { query }), normalizeProducts),
  product: (productId) => shape(request("GET", `/products/${productId}`), normalizeProduct),
  // Live: data { reviews, summary: { average, total, breakdown } }; spec: data is the list, the breakdown in meta.
  reviews: (productId, query) =>
    request("GET", `/products/${productId}/reviews`, { query }).then((reply) =>
      Array.isArray(reply.data)
        ? reply
        : { ...reply, data: reply.data?.reviews || [], meta: { ...reply.meta, breakdown: reply.data?.summary?.breakdown, ratingCount: reply.data?.summary?.total } },
    ),
  writeReview: (productId, body) => request("POST", `/products/${productId}/reviews`, { body }),

  // 4. Cart and wishlist
  cart: () => cartReply(request("GET", "/cart")),
  addToCart: (productId, quantity = 1) => cartReply(request("POST", "/cart/items", { body: { productId, quantity } })),
  setCartQty: (productId, quantity) => cartReply(request("PATCH", `/cart/items/${productId}`, { body: { quantity } })),
  removeFromCart: (productId) => cartReply(request("DELETE", `/cart/items/${productId}`)),
  mergeCart: (items) => cartReply(request("POST", "/cart/merge", { body: { items } })),
  applyCoupon: (code) => cartReply(request("POST", "/cart/coupon", { body: { code } })),
  removeCoupon: () => cartReply(request("DELETE", "/cart/coupon")),
  wishlist: () => shape(request("GET", "/wishlist"), (data) => normalizeProducts(normalizeWishlist(data))),
  addToWishlist: (productId) => request("POST", "/wishlist", { body: { productId } }),
  removeFromWishlist: (productId) => request("DELETE", `/wishlist/${productId}`),

  // 5. Checkout, payment and orders
  checkout: (body, idempotencyKey) => shape(request("POST", "/checkout", { body, headers: { "Idempotency-Key": idempotencyKey } }), normalizePaymentStart),
  verifyRazorpay: (body) => request("POST", "/payments/razorpay/verify", { body }),
  phonepeStatus: (orderId) => request("GET", `/payments/phonepe/status/${orderId}`),
  retryPayment: (orderId, paymentGateway) => shape(request("POST", `/orders/${orderId}/payment/retry`, { body: { paymentGateway } }), normalizePaymentStart),
  orders: (query) => shape(request("GET", "/orders", { query }), (rows) => (rows || []).map(normalizeOrder)),
  order: (orderId) => shape(request("GET", `/orders/${orderId}`), normalizeOrder),
  cancelOrder: (orderId, body) => shape(request("POST", `/orders/${orderId}/cancel`, { body }), normalizeOrder),
  requestReturn: (orderId, body) => request("POST", `/orders/${orderId}/returns`, { body }),
  track: (orderNumber, phone) => shape(request("GET", "/orders/track", { query: { orderNumber, phone } }), normalizeTrack),

  // 6. Affiliate
  joinAffiliate: () => request("POST", "/affiliate/join"),
  affiliate: () => request("GET", "/affiliate/me"),
  trackClick: (body) => request("POST", "/affiliate/clicks", { body }),
  referrals: (query) => request("GET", "/affiliate/referrals", { query }),
  earnings: () => request("GET", "/affiliate/earnings"),
  savePayoutDetails: (body) => request("PUT", "/affiliate/payout-details", { body }),
};
