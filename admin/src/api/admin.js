import { request } from "./client";

// One function per endpoint in admin-panel-api.json v1.1.0, in the spec's order.
// Paths are relative to /api/v1.
export const api = {
  // 0. Authentication and session
  login: (body) => request("POST", "/auth/login", { body }),
  me: () => request("GET", "/auth/me"),
  forgotPassword: (identifier) => request("POST", "/auth/forgot-password", { body: { identifier } }),
  resetPassword: (body) => request("POST", "/auth/reset-password", { body }),

  // 1. Dashboard, reports and system configuration
  dashboard: () => request("GET", "/admin/dashboard"),
  onboardingReport: (year) => request("GET", "/admin/reports/onboarding", { query: { year } }),
  revenueReport: (query) => request("GET", "/admin/reports/revenue", { query }),
  exportOrders: (query) => request("GET", "/admin/reports/export", { query, raw: true }),
  getSystemConfig: () => request("GET", "/admin/system-config"),
  updateSystemConfig: (body) => request("PUT", "/admin/system-config", { body }),
  listEmailTemplates: () => request("GET", "/admin/email-templates"),
  updateEmailTemplates: (templates) => request("PUT", "/admin/email-templates", { body: { templates } }),
  updateEmailTemplate: (key, body) => request("PUT", `/admin/email-templates/${encodeURIComponent(key)}`, { body }),
  sendTestNotification: (body) => request("POST", "/notifications/test", { body }),

  // 2. RBAC roles and sub-admins
  createRole: (body) => request("POST", "/admin/roles", { body }),
  listRoles: () => request("GET", "/admin/roles"),
  updateRole: (roleId, body) => request("PUT", `/admin/roles/${roleId}`, { body }),
  createSubAdmin: (body) => request("POST", "/admin/sub-admins", { body }),
  listSubAdmins: () => request("GET", "/admin/sub-admins"),
  setSubAdminStatus: (adminId, isActive) => request("PATCH", `/admin/sub-admins/${adminId}/status`, { body: { isActive } }),

  // 3. Users, vendors and KYC
  listUsers: (query) => request("GET", "/admin/users", { query }),
  createUser: (body) => request("POST", "/admin/users", { body }),
  setUserStatus: (userId, isActive) => request("PATCH", `/admin/users/${userId}/status`, { body: { isActive } }),
  listVendors: (query) => request("GET", "/admin/vendors", { query }),
  assignVendorExecutive: (vendorId, executiveId) => request("PATCH", `/admin/vendors/${vendorId}/executive`, { body: { executiveId } }),
  setVendorStatus: (vendorId, isStoreActive) => request("PATCH", `/admin/vendors/${vendorId}/status`, { body: { isStoreActive } }),
  listKycSubmissions: (query) => request("GET", "/admin/kyc/submissions", { query }),
  reviewKyc: (vendorId, body) => request("PATCH", `/admin/kyc/${vendorId}/review`, { body }),

  // 4. Categories and product moderation
  listCategories: () => request("GET", "/admin/categories"),
  createCategory: (body) => request("POST", "/categories/admin", { body }),
  updateCategory: (categoryId, body) => request("PUT", `/categories/admin/${categoryId}`, { body }),
  deleteCategory: (categoryId) => request("DELETE", `/categories/admin/${categoryId}`),
  listProducts: (query) => request("GET", "/admin/products", { query }),
  editProduct: (productId, body) => request("PUT", `/admin/products/${productId}`, { body }),
  setProductStatus: (productId, body) => request("PATCH", `/admin/products/${productId}/status`, { body }),
  reviewProduct: (productId, body) => request("PATCH", `/admin/products/${productId}/approval`, { body }),

  // 5. Orders, payments and logistics
  listOrders: (query) => request("GET", "/admin/orders", { query }),
  getOrder: (orderId) => request("GET", `/admin/orders/${orderId}`),
  updateSubOrderStatus: (subOrderId, body) => request("PATCH", `/admin/sub-orders/${subOrderId}/status`, { body }),
  listPayments: (query) => request("GET", "/admin/payments", { query }),
  createDeliveryPartner: (body) => request("POST", "/admin/delivery-partners", { body }),
  listDeliveryPartners: () => request("GET", "/admin/delivery-partners"),
  assignDeliveryPartner: (body) => request("POST", "/logistics/assign", { body }),
  updateShipmentStatus: (subOrderId, body) => request("PATCH", `/logistics/shipments/${subOrderId}/status`, { body }),

  // 6. Coupons and affiliates
  listCoupons: (query) => request("GET", "/admin/coupons", { query }),
  createCoupon: (body) => request("POST", "/admin/coupons", { body }),
  updateCoupon: (couponId, body) => request("PATCH", `/admin/coupons/${couponId}`, { body }),
  listAffiliates: (query) => request("GET", "/admin/affiliates", { query }),
  listAffiliateCommissions: (affiliateId, query) => request("GET", `/admin/affiliates/${affiliateId}/commissions`, { query }),
  updateCommissionRules: (body) => request("POST", "/affiliates/admin/commission-rules", { body }),
  processPayout: (body) => request("POST", "/affiliates/admin/payouts", { body }),

  // 7. Proposed in the vendor and customer API docs, not in v1.1.0 yet:
  // forgotPassword, resetPassword and assignVendorExecutive above, and returns here.
  listCategoryRequests: (query) => request("GET", "/admin/category-requests", { query }),
  reviewCategoryRequest: (requestId, body) => request("PATCH", `/admin/category-requests/${requestId}`, { body }),
  listReturns: (query) => request("GET", "/admin/returns", { query }),
  updateReturn: (returnId, body) => request("PATCH", `/admin/returns/${returnId}`, { body }),
};
