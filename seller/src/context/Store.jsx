import { createContext, useContext, useEffect, useState } from "react";
import { demoShops } from "../data/seed";

// Demo store. Everything lives in this browser until the vendor API is connected.
// v2 adds product approval, sub-categories, images and courier tracking.
const KEY = "gadgetbaba-seller-v2";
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

function stamp() {
  return new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

export const isPhone = (value) => /^\d{10}$/.test(String(value).trim());
export const isOtp = (value) => /^\d{6}$/.test(String(value).trim());

// Edits to these fields send an approved product back to review (vendor API doc, decision 3).
// Price, stock, weight and dimensions apply at once.
const REVIEW_FIELDS = ["name", "brand", "category", "subCategory", "description", "images"];

export function SellerProvider({ children }) {
  const [state, setState] = useState(load);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      setFlash("Browser storage is full. Remove some product photos.");
    }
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

  // Finds the account by email or 10-digit mobile.
  function findAccount(identifier) {
    const value = String(identifier || "").trim().toLowerCase();
    if (state.shops[value]) return value;
    return Object.keys(state.shops).find((email) => state.shops[email].user.phone === value) || "";
  }

  function maskedPhone(identifier) {
    const key = findAccount(identifier);
    const phone = key ? state.shops[key].user.phone : "";
    return phone ? `••••••${phone.slice(-4)}` : "";
  }

  function login(identifier, password) {
    if (!String(identifier).trim()) return "Enter your email or mobile number.";
    if (!password.trim()) return "Enter any password to continue.";
    const key = findAccount(identifier);
    if (!key) return "No seller account with that email or mobile. Register, or use a demo account.";
    setState((current) => ({ ...current, session: key }));
    return "";
  }

  // Step 1 of OTP login: POST /auth/otp/send { phone, purpose: "login" }.
  function startOtpLogin(phone) {
    if (!isPhone(phone)) return "Enter the 10-digit mobile number on your seller account.";
    if (!findAccount(phone)) return "No seller account uses that mobile number.";
    return "";
  }

  // Step 2: POST /auth/otp/verify. Any 6 digits work in the demo.
  function finishOtpLogin(phone, otp) {
    if (!isOtp(otp)) return "Enter the 6-digit code.";
    const key = findAccount(phone);
    if (!key) return "No seller account uses that mobile number.";
    setState((current) => ({ ...current, session: key }));
    return "";
  }

  // Forgot password: POST /auth/forgot-password, then /auth/otp/verify (reset_password)
  // and /auth/reset-password. The demo accepts any code and any new password.
  function resetPassword(identifier, otp, password, confirm) {
    if (!findAccount(identifier)) return "No seller account with that email or mobile.";
    if (!isOtp(otp)) return "Enter the 6-digit code we sent.";
    if (password.length < 8) return "Use at least 8 characters for the new password.";
    if (password !== confirm) return "The two passwords do not match.";
    notify("Password changed. Log in with the new password.");
    return "";
  }

  function checkRegistration(form) {
    const key = form.email.trim().toLowerCase();
    if (!form.name.trim() || !form.business.trim() || !form.city.trim()) return "Fill name, business and city.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) return "Enter a valid email.";
    if (!isPhone(form.phone)) return "Enter a 10-digit mobile number.";
    if (!form.password.trim()) return "Choose a password.";
    if (state.shops[key]) return "That email is already registered.";
    if (findAccount(form.phone)) return "That mobile number is already registered.";
    return "";
  }

  // Called after the mobile OTP is checked (POST /auth/vendor/register needs a verified phone).
  function register(form, otp) {
    const problem = checkRegistration(form);
    if (problem) return problem;
    if (!isOtp(otp)) return "Enter the 6-digit code sent to your mobile.";
    const key = form.email.trim().toLowerCase();
    const next = {
      user: {
        name: form.name.trim(),
        email: key,
        phone: form.phone.trim(),
        phoneVerified: true,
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
      shops: { ...current.shops, [key]: next },
    }));
    return "";
  }

  function logout() {
    setState((current) => ({ ...current, session: null }));
  }

  function updateProfile(form) {
    if (!form.business.trim() || !form.city.trim()) return "Business name and city are required.";
    if (!isPhone(form.phone)) return "Enter a 10-digit mobile number.";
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
    if (!form.category || !form.subCategory) return "Choose a category and a sub-category.";
    if (!Number.isFinite(price) || price <= 0) return "Enter a selling price.";
    if (Number.isFinite(mrp) && mrp < price) return "MRP cannot be lower than the selling price.";
    if (!Number.isInteger(qty) || qty < 0) return "Enter the available quantity as a whole number.";
    const existing = shop?.products.find((item) => item.id === productId);
    if (!existing && !form.images?.length) return "Add at least one product photo.";
    const next = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      subCategory: form.subCategory,
      price,
      mrp: Number.isFinite(mrp) ? mrp : price,
      qty,
      weight: form.weight.trim(),
      dimensions: form.dimensions.trim(),
      description: form.description.trim(),
      images: form.images,
    };
    let message = "Product updated.";
    let review = false;
    if (!existing) {
      review = true;
      message = "Product sent to GadgetBaba for approval. It goes live once approved.";
    } else if (existing.approval === "rejected") {
      review = true;
      message = "Changes sent for approval again.";
    } else if (existing.approval === "approved" && REVIEW_FIELDS.some((key) => JSON.stringify(existing[key] ?? "") !== JSON.stringify(next[key] ?? ""))) {
      review = true;
      message = "Saved. Title, photos, category or description changed, so the product goes back for approval.";
    }
    patchShop((current) => {
      if (!existing) {
        return {
          ...current,
          products: [{ id: `p${Date.now().toString().slice(-7)}`, status: "hidden", approval: "pending", reason: "", ...next }, ...current.products],
        };
      }
      return {
        ...current,
        products: current.products.map((item) =>
          item.id === productId ? { ...item, ...next, ...(review ? { approval: "pending", reason: "", status: "hidden" } : {}) } : item,
        ),
      };
    });
    notify(message);
    return "";
  }

  function setProductStatus(id, status) {
    const item = shop?.products.find((entry) => entry.id === id);
    if (status === "active" && item?.approval !== "approved") {
      notify("Only approved products can go live.");
      return;
    }
    patchShop((current) => ({
      ...current,
      products: current.products.map((entry) => (entry.id === id ? { ...entry, status } : entry)),
    }));
    notify(status === "active" ? "Product is live." : "Product hidden from buyers.");
  }

  function advanceOrder(id, extra = {}) {
    const order = shop?.orders.find((item) => item.id === id);
    const flow = { placed: "processing", processing: "ready", ready: "dispatched" };
    const next = flow[order?.status];
    if (!next) return "This order cannot move further from the seller portal.";
    if (next === "dispatched" && !extra.partner) return "Choose a delivery partner before dispatch.";
    if (next === "dispatched" && !extra.awb?.trim()) return "Enter the AWB (tracking number) from the courier.";
    patchShop((current) => ({
      ...current,
      orders: current.orders.map((item) =>
        item.id === id
          ? {
              ...item,
              status: next,
              partner: next === "dispatched" ? extra.partner : item.partner,
              awb: next === "dispatched" ? extra.awb.trim().toUpperCase() : item.awb,
              tracking: next === "dispatched"
                ? [...(item.tracking || []), { status: "dispatched", note: `Handed to ${extra.partner} from ${current.user.business}, ${current.user.city}`, at: stamp() }]
                : item.tracking || [],
            }
          : item,
      ),
    }));
    notify("Order status updated.");
    return "";
  }

  // Demo only: plays the next courier scan. With the API, these updates come from
  // GadgetBaba logistics or the courier, and the seller just reads them.
  function simulateCourier(id) {
    const steps = { dispatched: ["in_transit", "Arrived at the courier hub"], in_transit: ["out_for_delivery", "Out for delivery with the courier"], out_for_delivery: ["delivered", "Delivered to the customer"] };
    patchShop((current) => ({
      ...current,
      orders: current.orders.map((item) => {
        const step = steps[item.status];
        if (item.id !== id || !step) return item;
        return { ...item, status: step[0], tracking: [...(item.tracking || []), { status: step[0], note: step[1], at: stamp() }] };
      }),
    }));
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
    startOtpLogin,
    finishOtpLogin,
    resetPassword,
    maskedPhone,
    checkRegistration,
    register,
    logout,
    updateProfile,
    submitKyc,
    saveProduct,
    setProductStatus,
    advanceOrder,
    simulateCourier,
    resetDemo,
  };

  return <SellerContext.Provider value={value}>{children}</SellerContext.Provider>;
}

export function useSeller() {
  return useContext(SellerContext);
}
