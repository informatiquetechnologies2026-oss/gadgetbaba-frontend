// The 11 RBAC modules from the admin API spec, in the order the role editor shows them.
export const MODULE_KEYS = [
  "users",
  "vendors",
  "kyc",
  "products",
  "categories",
  "orders",
  "logistics",
  "affiliates",
  "payments",
  "reports",
  "systemConfig",
];

export const MODULE_LABELS = {
  users: "Users",
  vendors: "Vendors",
  kyc: "KYC",
  products: "Products",
  categories: "Categories",
  orders: "Orders",
  logistics: "Logistics",
  affiliates: "Affiliates",
  payments: "Payments",
  reports: "Reports",
  systemConfig: "System config",
};

export const ACTIONS = ["read", "create", "update", "delete"];

export function emptyPermissions() {
  return Object.fromEntries(MODULE_KEYS.map((key) => [key, { read: false, create: false, update: false, delete: false }]));
}

export function normalizePermissions(source) {
  const result = emptyPermissions();
  for (const key of MODULE_KEYS) {
    for (const action of ACTIONS) result[key][action] = Boolean(source?.[key]?.[action]);
  }
  return result;
}
