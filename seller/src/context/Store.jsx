import { createContext, useContext, useEffect, useState } from "react";
import { demoShops } from "../data/seed";

const KEY = "gadgetbaba-seller-v1";
const SellerContext = createContext(null);

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "");
    if (parsed?.shops && parsed.shops["seller@gadgetbaba.test"]) return parsed;
  } catch {
    /* use the demo shops */
  }
  return { session: null, shops: structuredClone(demoShops) };
}

function emptyKyc() {
  return { status: "not_submitted", pan: "", bank: "", account: "", ifsc: "", doc: "", note: "" };
}

export function SellerProvider({ children }) {
  const [state, setState] = useState(load);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const shop = state.session ? state.shops[state.session] : null;

  function notify(message) {
    setFlash(message);
    window.setTimeout(() => setFlash(""), 2600);
  }

  function patchShop(recipe) {
    setState((current) => {
      const email = current.session;
      if (!email || !current.shops[email]) return current;
      return {
        ...current,
        shops: { ...current.shops, [email]: recipe(current.shops[email]) },
      };
    });
  }

  function login(email, password) {
    const key = email.trim().toLowerCase();
    if (!password.trim()) return "Enter any password to continue.";
    if (!state.shops[key]) return "No seller account with that email. Register, or use a demo account.";
    setState((current) => ({ ...current, session: key }));
    return "";
  }

  function register(form) {
    const key = form.email.trim().toLowerCase();
    if (!form.name.trim() || !form.business.trim() || !form.city.trim()) return "Fill name, business and city.";
    if (!/^\d{10}$/.test(form.phone)) return "Enter a 10-digit mobile number.";
    if (!passwordOk(form.password)) return "Enter any password to continue.";
    if (state.shops[key]) return "That email is already registered.";
    const shop = {
      user: {
        name: form.name.trim(),
        email: key,
        phone: form.phone,
        business: form.business.trim(),
        gst: "",
        city: form.city.trim(),
        status: "pending",
        kyc: emptyKyc(),
      },
      products: [],
      orders: [],
    };
    setState((current) => ({
      session: key,
      shops: { ...current.shops, [key]: shop },
    }));
    return "";
  }

  function logout() {
    setState((current) => ({ ...current, session: null }));
  }

  function updateProfile(form) {
    if (!form.business.trim() || !form.city.trim()) return "Business name and city are required.";
    if (!/^\d{10}$/.test(form.phone)) return "Enter a 10-digit mobile number.";
    patchShop((current) => ({
      ...current,
      user: {
        ...current.user,
        name: form.name.trim(),
        phone: form.phone,
        business: form.business.trim(),
        gst: form.gst.trim().toUpperCase(),
        city: form.city.trim(),
      },
    }));
    notify("Profile saved.");
    return "";
  }

  function submitKyc(form) {
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(form.pan.trim().toUpperCase())) return "Enter a valid PAN, like ABCDE1234F.";
    if (!form.bank.trim() || !form.account.trim() || !form.ifsc.trim()) return "Add bank name, account number and IFSC.";
    if (!form.doc.trim()) return "Add the KYC document file name.";
    patchShop((current) => ({
      ...current,
      user: {
        ...current.user,
        kyc: {
          status: "submitted",
          pan: form.pan.trim().toUpperCase(),
          bank: form.bank.trim(),
          account: form.account.trim(),
          ifsc: form.ifsc.trim().toUpperCase(),
          doc: form.doc.trim(),
          note: "",
        },
      },
    }));
    notify("KYC submitted. GadgetBaba will review it in the admin portal.");
    return "";
  }

  function saveProduct(form, productId) {
    const price = Number(form.price);
    const qty = Number(form.qty);
    const mrp = form.mrp === "" ? price : Number(form.mrp);
    if (!form.name.trim() || !form.brand.trim()) return "Add a product name and brand.";
    if (!Number.isFinite(price) || price <= 0) return "Enter a selling price.";
    if (!Number.isFinite(qty) || qty < 0) return "Enter the available quantity.";
    const next = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      price,
      mrp: Number.isFinite(mrp) ? mrp : price,
      qty,
      weight: form.weight.trim(),
      dimensions: form.dimensions.trim(),
      description: form.description.trim(),
      image: form.image.trim() || "product.jpg",
    };
    patchShop((current) => {
      if (productId === "new") {
        return {
          ...current,
          products: [{ id: `p${Date.now().toString().slice(-7)}`, status: "active", ...next }, ...current.products],
        };
      }
      return {
        ...current,
        products: current.products.map((item) => (item.id === productId ? { ...item, ...next } : item)),
      };
    });
    notify(productId === "new" ? "Product published to your catalog." : "Product updated.");
    return "";
  }

  function setProductStatus(id, status) {
    patchShop((current) => ({
      ...current,
      products: current.products.map((item) => (item.id === id ? { ...item, status } : item)),
    }));
    notify(status === "active" ? "Product is live." : "Product hidden from buyers.");
  }

  function advanceOrder(id, extra = {}) {
    const order = shop?.orders.find((item) => item.id === id);
    const flow = { placed: "processing", processing: "ready", ready: "dispatched" };
    const next = flow[order?.status];
    if (!next) return "This order cannot move further from the seller portal.";
    if (next === "dispatched" && !extra.partner) return "Choose a delivery partner before dispatch.";
    patchShop((current) => ({
      ...current,
      orders: current.orders.map((item) =>
        item.id === id
          ? {
              ...item,
              status: next,
              partner: next === "dispatched" ? extra.partner : item.partner,
              awb: next === "dispatched" ? extra.awb.trim() : item.awb,
            }
          : item,
      ),
    }));
    notify("Order status updated.");
    return "";
  }

  function resetDemo() {
    localStorage.removeItem(KEY);
    window.location.href = "/login";
  }

  const value = {
    flash,
    session: state.session,
    shop,
    active: shop?.user.status === "active",
    login,
    register,
    logout,
    updateProfile,
    submitKyc,
    saveProduct,
    setProductStatus,
    advanceOrder,
    resetDemo,
  };

  return <SellerContext.Provider value={value}>{children}</SellerContext.Provider>;
}

function passwordOk(password) {
  return Boolean(password?.trim());
}

export function useSeller() {
  return useContext(SellerContext);
}
