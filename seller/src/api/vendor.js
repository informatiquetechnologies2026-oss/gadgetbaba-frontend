import { request } from "./client";

// One function per endpoint in vendor-api.json v1.0.0 (paths relative to /api/v1).
export const api = {
  // 1. Sign-up, auth, password and email verification
  register: (body) => request("POST", "/auth/vendor/register", { body }),
  sendOtp: (body) => request("POST", "/auth/otp/send", { body }),
  verifyOtp: (body) => request("POST", "/auth/otp/verify", { body }),
  login: (body) => request("POST", "/auth/login", { body }),
  me: () => request("GET", "/auth/me"),
  logout: (refreshToken) => request("POST", "/auth/logout", { body: { refreshToken } }),
  forgotPassword: (identifier) => request("POST", "/auth/forgot-password", { body: { identifier } }),
  resetPassword: (body) => request("POST", "/auth/reset-password", { body }),
  changePassword: (body) => request("PATCH", "/auth/change-password", { body }),
  sendEmailVerification: () => request("POST", "/auth/email/send-verification"),
  verifyEmail: (token) => request("POST", "/auth/email/verify", { body: { token } }),

  // 2. Profile, uploads and KYC
  getProfile: () => request("GET", "/vendor/profile"),
  updateProfile: (body) => request("PUT", "/vendor/profile", { body }),
  getKyc: () => request("GET", "/vendor/kyc"),
  saveKyc: (body) => request("PUT", "/vendor/kyc", { body }),
  addKycDocument: (body) => request("POST", "/vendor/kyc/documents", { body }),
  removeKycDocument: (documentId) => request("DELETE", `/vendor/kyc/documents/${documentId}`),
  submitKyc: () => request("POST", "/vendor/kyc/submit"),

  // 3. Categories and products
  categories: () => request("GET", "/categories"),
  requestCategory: (body) => request("POST", "/vendor/category-requests", { body }),
  listCategoryRequests: (query) => request("GET", "/vendor/category-requests", { query }),
  listProducts: (query) => request("GET", "/vendor/products", { query }),
  getProduct: (productId) => request("GET", `/vendor/products/${productId}`),
  createProduct: (body) => request("POST", "/vendor/products", { body }),
  updateProduct: (productId, body) => request("PUT", `/vendor/products/${productId}`, { body }),
  setProductStatus: (productId, status) => request("PATCH", `/vendor/products/${productId}/status`, { body: { status } }),
  setProductStock: (productId, stock) => request("PATCH", `/vendor/products/${productId}/stock`, { body: { stock } }),
  deleteProduct: (productId) => request("DELETE", `/vendor/products/${productId}`),

  // 4. Orders, shipping, dashboard and sales
  listOrders: (query) => request("GET", "/vendor/orders", { query }),
  getOrder: (subOrderId) => request("GET", `/vendor/orders/${subOrderId}`),
  setOrderStatus: (subOrderId, body) => request("PATCH", `/vendor/orders/${subOrderId}/status`, { body }),
  savePackage: (subOrderId, body) => request("PUT", `/vendor/orders/${subOrderId}/package`, { body }),
  cancelOrder: (subOrderId, reason) => request("PATCH", `/vendor/orders/${subOrderId}/cancel`, { body: { reason } }),
  deliveryPartners: () => request("GET", "/vendor/delivery-partners"),
  attachShipment: (subOrderId, body) => request("POST", `/vendor/orders/${subOrderId}/shipment`, { body }),
  dashboard: () => request("GET", "/vendor/dashboard"),
  salesReport: (query) => request("GET", "/vendor/reports/sales", { query }),

  // Demo only: plays the next courier scan. Not part of the API.
  demoCourierScan: (subOrderId) => request("POST", `/__demo/courier-scan/${subOrderId}`),
};
