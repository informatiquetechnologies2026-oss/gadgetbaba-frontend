import { request } from "./client";

// Every customer endpoint in customer-api.json v1.0.0, in the order of the spec.
export const api = {
  // 1. Auth
  sendOtp: (body) => request("POST", "/auth/otp/send", { body }),
  verifyOtp: (body) => request("POST", "/auth/otp/verify", { body }),
  login: (identifier, password) => request("POST", "/auth/login", { body: { identifier, password } }),
  me: () => request("GET", "/auth/me"),
  logout: (refreshToken) => request("POST", "/auth/logout", { body: { refreshToken } }),
  forgotPassword: (identifier) => request("POST", "/auth/forgot-password", { body: { identifier } }),
  resetPassword: (body) => request("POST", "/auth/reset-password", { body }),
  verifyEmail: (token) => request("POST", "/auth/email/verify", { body: { token } }),

  // 2. Profile and addresses
  updateProfile: (body) => request("PUT", "/me/profile", { body }),
  addresses: () => request("GET", "/me/addresses"),
  addAddress: (body) => request("POST", "/me/addresses", { body }),
  updateAddress: (addressId, body) => request("PUT", `/me/addresses/${addressId}`, { body }),
  removeAddress: (addressId) => request("DELETE", `/me/addresses/${addressId}`),
  setDefaultAddress: (addressId) => request("PATCH", `/me/addresses/${addressId}/default`),

  // 3. Catalog
  config: () => request("GET", "/config/public"),
  home: () => request("GET", "/home"),
  categories: () => request("GET", "/categories"),
  products: (query) => request("GET", "/products", { query }),
  product: (productId) => request("GET", `/products/${productId}`),
  reviews: (productId, query) => request("GET", `/products/${productId}/reviews`, { query }),
  writeReview: (productId, body) => request("POST", `/products/${productId}/reviews`, { body }),

  // 4. Cart and wishlist
  cart: () => request("GET", "/cart"),
  addToCart: (productId, quantity = 1) => request("POST", "/cart/items", { body: { productId, quantity } }),
  setCartQty: (productId, quantity) => request("PATCH", `/cart/items/${productId}`, { body: { quantity } }),
  removeFromCart: (productId) => request("DELETE", `/cart/items/${productId}`),
  mergeCart: (items) => request("POST", "/cart/merge", { body: { items } }),
  applyCoupon: (code) => request("POST", "/cart/coupon", { body: { code } }),
  removeCoupon: () => request("DELETE", "/cart/coupon"),
  wishlist: () => request("GET", "/wishlist"),
  addToWishlist: (productId) => request("POST", "/wishlist", { body: { productId } }),
  removeFromWishlist: (productId) => request("DELETE", `/wishlist/${productId}`),

  // 5. Checkout, payment and orders
  checkout: (body, idempotencyKey) => request("POST", "/checkout", { body, headers: { "Idempotency-Key": idempotencyKey } }),
  verifyRazorpay: (body) => request("POST", "/payments/razorpay/verify", { body }),
  phonepeStatus: (orderId) => request("GET", `/payments/phonepe/status/${orderId}`),
  retryPayment: (orderId, paymentGateway) => request("POST", `/orders/${orderId}/payment/retry`, { body: { paymentGateway } }),
  orders: (query) => request("GET", "/orders", { query }),
  order: (orderId) => request("GET", `/orders/${orderId}`),
  cancelOrder: (orderId, body) => request("POST", `/orders/${orderId}/cancel`, { body }),
  requestReturn: (orderId, body) => request("POST", `/orders/${orderId}/returns`, { body }),
  track: (orderNumber, phone) => request("GET", "/orders/track", { query: { orderNumber, phone } }),

  // 6. Affiliate
  joinAffiliate: () => request("POST", "/affiliate/join"),
  affiliate: () => request("GET", "/affiliate/me"),
  trackClick: (body) => request("POST", "/affiliate/clicks", { body }),
  referrals: (query) => request("GET", "/affiliate/referrals", { query }),
  earnings: () => request("GET", "/affiliate/earnings"),
  savePayoutDetails: (body) => request("PUT", "/affiliate/payout-details", { body }),
};
