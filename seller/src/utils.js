// Whole rupees without decimals; amounts with paise (after a percentage coupon) with two.
export function inr(value) {
  const amount = Math.round((Number(value) || 0) * 100) / 100;
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
}

export function day(value) {
  if (!value) return "—";
  const date = new Date(value);
  // Non-breaking spaces keep "23 Dec 2026" on one line in narrow table columns.
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }).replace(/ /g, "\u00a0");
}

export function dayTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

const LABELS = {
  received: "New",
  processing: "Processing",
  ready_for_dispatch: "Ready for dispatch",
  partner_assigned: "Courier assigned",
  dispatched: "Dispatched",
  in_transit: "In transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
  return_requested: "Return requested",
  returned: "Returned",
  draft: "Not live",
  active: "Live",
  inactive: "Hidden",
  pending: "In review",
  approved: "Approved",
  rejected: "Rejected",
  not_submitted: "Not submitted",
  correction_required: "Correction needed",
  pan_card: "PAN card",
  gst_certificate: "GST certificate",
  cancelled_cheque: "Cancelled cheque",
  system: "GadgetBaba",
  vendor: "You",
  logistics: "Courier",
  customer: "Customer",
  admin: "GadgetBaba",
};

export function label(value) {
  if (!value) return "—";
  return LABELS[value] || String(value).replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

export function tone(value) {
  if (["active", "approved", "delivered"].includes(value)) return "good";
  if (["rejected", "cancelled", "returned"].includes(value)) return "bad";
  if (["partner_assigned", "dispatched", "in_transit", "ready_for_dispatch", "return_requested"].includes(value)) return "info";
  if (["draft", "inactive", "not_submitted"].includes(value)) return "mute";
  return "wait";
}

// A populated reference ({ _id, name }) or a bare id.
export const refId = (value) => (value && typeof value === "object" ? value._id : value || "");
export const refName = (value) => (value && typeof value === "object" ? value.name || value.storeName || "" : "");

// Order groups used by the dashboard and order tabs (vendor API doc).
export const ORDER_GROUPS = {
  pending: ["received", "processing", "ready_for_dispatch"],
  dispatched: ["partner_assigned", "dispatched", "in_transit"],
  completed: ["delivered"],
  closed: ["cancelled", "return_requested", "returned"],
};

export function errorText(error) {
  if (!error) return "";
  return error.message || "Something went wrong.";
}
