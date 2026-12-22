// Side menu. Each entry shows when the admin holds the permission its endpoints need.
export const NAV = [
  { to: "/", label: "Dashboard", allow: () => true },
  { to: "/users", label: "Users", allow: ({ can }) => can("users") },
  { to: "/vendors", label: "Vendors", allow: ({ can }) => can("vendors") },
  { to: "/kyc", label: "KYC", allow: ({ can }) => can("kyc") },
  { to: "/categories", label: "Categories", allow: ({ can }) => can("categories") },
  { to: "/category-requests", label: "Category requests", allow: ({ can }) => can("categories") },
  { to: "/products", label: "Products", allow: ({ can }) => can("products") },
  { to: "/orders", label: "Orders", allow: ({ can }) => can("orders") },
  { to: "/returns", label: "Returns", allow: ({ can }) => can("orders") },
  { to: "/payments", label: "Payments", allow: ({ can }) => can("payments") },
  { to: "/logistics", label: "Logistics", allow: ({ can }) => can("logistics") || can("logistics", "update") },
  { to: "/coupons", label: "Coupons", allow: ({ can }) => can("systemConfig") || can("systemConfig", "create") },
  { to: "/affiliates", label: "Affiliates", allow: ({ can }) => can("affiliates") || can("affiliates", "update") },
  { to: "/reports", label: "Reports", allow: ({ can }) => can("reports") },
  { to: "/access", label: "Roles & sub-admins", allow: ({ can, isSuper }) => isSuper || can("systemConfig") },
  { to: "/settings", label: "Settings", allow: ({ can, isSuper }) => isSuper || can("systemConfig") || can("systemConfig", "update") },
];
