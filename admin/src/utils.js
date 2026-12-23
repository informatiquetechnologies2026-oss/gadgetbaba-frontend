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

const LABELS = {
  super_admin: "Super admin",
  sub_admin: "Sub-admin",
  not_submitted: "Not submitted",
  correction_required: "Correction required",
  ready_for_dispatch: "Ready for dispatch",
  partner_assigned: "Partner assigned",
  in_transit: "In transit",
  return_requested: "Return requested",
  razorpay: "Razorpay",
  phonepe: "PhonePe",
  sms: "SMS",
  pan_card: "PAN card",
  gst_certificate: "GST certificate",
  cancelled_cheque: "Cancelled cheque",
  email: "Email",
  picked_up: "Picked up",
  not_as_described: "Not as described",
  wrong_item: "Wrong item sent",
  damaged: "Arrived damaged",
  changed_mind: "Changed my mind",
};

export function label(value) {
  if (value === true) return "Active";
  if (value === false) return "Inactive";
  if (!value) return "—";
  return LABELS[value] || String(value).replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

export function tone(value) {
  if (value === true || ["active", "approved", "paid", "delivered"].includes(value)) return "good";
  if (value === false || ["rejected", "failed", "cancelled", "inactive", "blocked", "returned"].includes(value)) return "bad";
  if (["dispatched", "in_transit", "partner_assigned", "refunded", "return_requested", "picked_up"].includes(value)) return "info";
  if (["not_submitted", "draft"].includes(value)) return "mute";
  return "wait";
}

// Shows a populated reference ({ name } / { storeName }) or falls back to the raw ID.
export function refName(ref) {
  if (!ref) return "—";
  if (typeof ref === "object") return ref.name || ref.storeName || ref.email || ref._id || "—";
  return String(ref);
}

export function shortId(value) {
  const text = typeof value === "object" && value ? value._id : value;
  return text ? `…${String(text).slice(-6)}` : "—";
}

// Builds a request body from form fields, leaving out blanks so optional fields stay optional.
export function compact(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== "" && value !== undefined));
}

export function toNumber(value) {
  return value === "" || value === null || value === undefined ? undefined : Number(value);
}
