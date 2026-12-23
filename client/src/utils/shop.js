// Labels and small helpers shared by the shop pages. Field names follow the customer API.

const STATUS = {
  awaiting_payment: "Awaiting payment",
  received: "Order placed",
  processing: "Packing",
  ready_for_dispatch: "Ready to ship",
  partner_assigned: "Courier assigned",
  dispatched: "Shipped",
  in_transit: "In transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
  return_requested: "Return requested",
  returned: "Returned",
  // Overall order status from GET /orders
  active: "In progress",
  payment_pending: "Payment pending",
  payment_expired: "Payment not completed",
  // Returns
  requested: "Requested",
  approved: "Approved",
  rejected: "Rejected",
  picked_up: "Picked up",
  refunded: "Refunded",
  // Affiliate commission
  pending: "Pending",
  paid: "Paid",
};

export function statusLabel(status) {
  return STATUS[status] || String(status || "").replace(/_/g, " ");
}

export function statusTone(status) {
  if (["delivered", "returned", "refunded", "paid", "approved"].includes(status)) return "is-done";
  if (["cancelled", "rejected", "payment_expired"].includes(status)) return "is-bad";
  return "";
}

// The customer-facing tracking steps, from payment to the doorstep.
export const ORDER_STEPS = [
  ["received", "Placed"],
  ["processing", "Packing"],
  ["ready_for_dispatch", "Ready"],
  ["dispatched", "Shipped"],
  ["in_transit", "In transit"],
  ["delivered", "Delivered"],
];

export function stepIndex(status) {
  if (status === "partner_assigned") return 2;
  return ORDER_STEPS.findIndex(([id]) => id === status);
}

// POST /orders/:orderId/returns reason values.
export const RETURN_REASONS = [
  ["damaged", "Arrived damaged"],
  ["not_working", "Not working or defective"],
  ["wrong_item", "Wrong item sent"],
  ["not_as_described", "Not as described"],
  ["other", "Something else"],
];

export const RETURN_STEPS = [
  ["requested", "Requested"],
  ["approved", "Approved"],
  ["picked_up", "Picked up"],
  ["received", "Checked"],
  ["refunded", "Refunded"],
];

export function reasonLabel(id) {
  return RETURN_REASONS.find(([key]) => key === id)?.[1] || statusLabel(id);
}

export function day(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function dayTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

// The spec gives inStock and maxPerOrder (lower of stock and the per-order limit); the live API gives the exact stock.
export function stockText(product, limit = 5) {
  if (!product) return { tone: "ok", text: "" };
  if (typeof product.stock === "number") {
    if (product.stock <= 0) return { tone: "out", text: "Out of stock" };
    return product.stock < limit ? { tone: "low", text: `Only ${product.stock} left` } : { tone: "ok", text: "In stock" };
  }
  if (product.inStock === false || product.maxPerOrder === 0) return { tone: "out", text: "Out of stock" };
  if (product.stockLeft || (product.maxPerOrder && product.maxPerOrder < limit)) return { tone: "low", text: `Only ${product.stockLeft || product.maxPerOrder} left` };
  return { tone: "ok", text: "In stock" };
}

export function discountOf(product) {
  if (product.discountPercent !== undefined) return product.discountPercent;
  return product.mrp > product.sellingPrice ? Math.round((1 - product.sellingPrice / product.mrp) * 100) : 0;
}

// Product card fields kept for the guest cart and wishlist, which live in the browser.
export function cardOf(product) {
  return {
    _id: product._id, title: product.title, brand: product.brand, image: product.image || product.images?.[0] || "", sellingPrice: product.sellingPrice, mrp: product.mrp,
    discountPercent: discountOf(product), inStock: product.inStock !== false, stock: product.stock, maxPerOrder: product.maxPerOrder ?? (typeof product.stock === "number" ? Math.min(product.stock, 5) : 5), rating: product.rating, ratingCount: product.ratingCount,
    seller: product.seller || null,
  };
}

// Phone numbers go to the API as +91XXXXXXXXXX.
export { localPhone, toPhone } from "../api/client";

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
export const strongPassword = (value) => value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
export const PASSWORD_HINT = "At least 8 characters with an uppercase letter, a lowercase letter and a number.";

export function compact(count) {
  if (!count) return "0";
  if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1).replace(/\.0$/, "")}k`;
  return String(count);
}
