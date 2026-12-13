export function inr(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export const statusLabel = {
  placed: "Placed",
  processing: "Processing",
  ready: "Ready",
  dispatched: "Dispatched",
  in_transit: "In transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
  active: "Active",
  inactive: "Inactive",
  pending: "Pending",
  approved: "Approved",
  submitted: "Submitted",
  rejected: "Rejected",
  correction: "Correction",
  paused: "Paused",
  hidden: "Hidden",
};

export function statusTone(status) {
  if (["active", "approved", "delivered"].includes(status)) return "good";
  if (["rejected", "cancelled", "inactive"].includes(status)) return "bad";
  if (["dispatched", "in_transit", "ready"].includes(status)) return "info";
  if (["paused", "hidden"].includes(status)) return "mute";
  return "wait";
}
