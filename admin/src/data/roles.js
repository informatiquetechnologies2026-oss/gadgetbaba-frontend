export const MODULES = [
  ["dashboard", "Dashboard", "/"],
  ["customers", "Customers", "/customers"],
  ["vendors", "Vendors", "/vendors"],
  ["onboarding", "Onboarding", "/onboarding"],
  ["kyc", "KYC", "/kyc"],
  ["products", "Products", "/products"],
  ["categories", "Categories", "/categories"],
  ["orders", "Orders", "/orders"],
  ["logistics", "Logistics", "/logistics"],
  ["affiliates", "Affiliates", "/affiliates"],
  ["revenue", "Revenue", "/revenue"],
  ["reports", "Reports", "/reports"],
  ["team", "Team", "/team"],
  ["settings", "Settings", "/settings"],
];

export const ALL_MENUS = MODULES.map(([id]) => id);

export const ROLES = [
  { id: "super", title: "Super Admin", name: "Aarav Mehta", email: "super@gadgetbaba.test", menus: ALL_MENUS },
  { id: "accounts", title: "Account Manager", name: "Meera Iyer", email: "accounts@gadgetbaba.test", menus: ["dashboard", "customers", "vendors"] },
  { id: "onboarding", title: "Onboarding Executive", name: "Neha Sharma", email: "onboard@gadgetbaba.test", menus: ["dashboard", "onboarding", "vendors"] },
  { id: "kyc", title: "KYC Manager", name: "Imran Ali", email: "kyc@gadgetbaba.test", menus: ["dashboard", "kyc", "vendors"] },
  { id: "orders", title: "Order Manager", name: "Pooja Nair", email: "orders@gadgetbaba.test", menus: ["dashboard", "orders", "logistics"] },
  { id: "revenue", title: "Revenue Manager", name: "Rahul Desai", email: "revenue@gadgetbaba.test", menus: ["dashboard", "revenue", "reports"] },
  { id: "products", title: "Product Manager", name: "Sana Qureshi", email: "products@gadgetbaba.test", menus: ["dashboard", "products", "categories"] },
];

export function roleById(id) {
  return ROLES.find((role) => role.id === id);
}
