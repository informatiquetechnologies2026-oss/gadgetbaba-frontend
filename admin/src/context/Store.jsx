import { createContext, useContext, useEffect, useState } from "react";
import { ALL_MENUS, ROLES, roleById } from "../data/roles";
import { seedState } from "../data/seed";

const KEY = "gadgetbaba-admin-v1";
const AdminContext = createContext(null);

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "");
    if (parsed?.vendors && parsed?.access && parsed?.orders) return parsed;
  } catch {
    /* seed */
  }
  return seedState();
}

export function AdminProvider({ children }) {
  const [state, setState] = useState(load);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  function notify(message) {
    setFlash(message);
    window.setTimeout(() => setFlash(""), 2600);
  }

  const menus = state.session?.roleId === "super" ? ALL_MENUS : state.access[state.session?.roleId] || [];

  function can(module) {
    return menus.includes(module);
  }

  function login(email, password) {
    const key = email.trim().toLowerCase();
    if (!password.trim()) return "Enter any password to continue.";
    const builtIn = ROLES.find((role) => role.email === key);
    if (builtIn) {
      setState((current) => ({
        ...current,
        session: { email: key, roleId: builtIn.id, name: builtIn.name, title: builtIn.title },
      }));
      return "";
    }
    const extra = state.team.find((item) => item.email === key);
    if (!extra) return "No admin account with that email.";
    if (!extra.active) return "This account is deactivated.";
    const extraRole = roleById(extra.roleId);
    setState((current) => ({
      ...current,
      session: { email: key, roleId: extra.roleId, name: extra.name, title: extraRole?.title || "Admin" },
    }));
    return "";
  }

  function logout() {
    setState((current) => ({ ...current, session: null }));
  }

  function mapList(key, id, recipe) {
    setState((current) => ({
      ...current,
      [key]: current[key].map((item) => (item.id === id ? recipe(item) : item)),
    }));
  }

  function reviewKyc(id, decision, note) {
    mapList("vendors", id, (vendor) => ({
      ...vendor,
      kyc: decision,
      account: decision === "approved" ? "active" : decision === "rejected" ? "inactive" : vendor.account,
      note: note || vendor.note,
    }));
    notify(decision === "approved" ? "KYC approved and vendor activated." : decision === "rejected" ? "KYC rejected." : "Correction requested.");
  }

  function setVendorAccount(id, account) {
    mapList("vendors", id, (vendor) => ({ ...vendor, account }));
    notify(account === "active" ? "Vendor activated." : "Vendor deactivated.");
  }

  function setCustomerActive(id, active) {
    mapList("customers", id, (customer) => ({ ...customer, active }));
    notify(active ? "Customer activated." : "Customer deactivated.");
  }

  function reviewProduct(id, status) {
    mapList("products", id, (product) => ({ ...product, status }));
    notify("Product status updated.");
  }

  function saveProduct(id, patch) {
    mapList("products", id, (product) => ({ ...product, ...patch, price: Number(patch.price), qty: Number(patch.qty) }));
    notify("Product saved.");
  }

  function addCategory(name) {
    const trimmed = name.trim();
    if (!trimmed) return "Enter a category name.";
    const id = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (state.categories.some((item) => item.id === id || item.name.toLowerCase() === trimmed.toLowerCase())) {
      return "That category already exists.";
    }
    setState((current) => {
      if (current.categories.some((item) => item.id === id)) return current;
      return { ...current, categories: [...current.categories, { id, name: trimmed }] };
    });
    notify("Category added.");
    return "";
  }

  function updateOrder(id, patch) {
    mapList("orders", id, (order) => ({ ...order, ...patch }));
    notify("Order updated.");
  }

  function setAffiliate(id, patch) {
    mapList("affiliates", id, (item) => ({ ...item, ...patch, rate: Number(patch.rate) }));
    notify("Affiliate updated.");
  }

  function createAdmin(form) {
    const email = form.email.trim().toLowerCase();
    if (!form.name.trim()) return "Enter a name.";
    if (!email.includes("@")) return "Enter an email.";
    if (ROLES.some((role) => role.email === email) || state.team.some((item) => item.email === email)) {
      return "That email is already an admin.";
    }
    const member = { id: `t${Date.now().toString().slice(-6)}`, name: form.name.trim(), email, roleId: form.roleId, active: true };
    setState((current) => {
      if (current.team.some((item) => item.email === email)) return current;
      return { ...current, team: [...current.team, member] };
    });
    notify("Sub-admin created. They can log in with any password.");
    return "";
  }

  function setAdminActive(id, active) {
    mapList("team", id, (item) => ({ ...item, active }));
    notify(active ? "Account activated." : "Account deactivated.");
  }

  function setAccess(roleId, menus) {
    const next = menus.includes("dashboard") ? menus : ["dashboard", ...menus];
    setState((current) => ({ ...current, access: { ...current.access, [roleId]: next } }));
    notify("Role access updated.");
  }

  function saveSettings(settings, templates) {
    setState((current) => ({
      ...current,
      settings: { ...settings, commission: Number(settings.commission) || 0 },
      templates,
    }));
    notify("Settings saved.");
  }

  function resetDemo() {
    localStorage.removeItem(KEY);
    window.location.href = "/login";
  }

  const value = {
    state,
    flash,
    menus,
    can,
    login,
    logout,
    notify,
    reviewKyc,
    setVendorAccount,
    setCustomerActive,
    reviewProduct,
    saveProduct,
    addCategory,
    updateOrder,
    setAffiliate,
    createAdmin,
    setAdminActive,
    setAccess,
    saveSettings,
    resetDemo,
  };

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  return useContext(AdminContext);
}
