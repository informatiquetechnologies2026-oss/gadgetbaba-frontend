export function inr(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export function orderTotal(order) {
  return order.items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

export const statusLabel = {
  placed: "Placed",
  processing: "Processing",
  ready: "Ready for dispatch",
  dispatched: "Dispatched",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  active: "Active",
  hidden: "Hidden",
  approved: "Approved",
  submitted: "In review",
  rejected: "Rejected",
  not_submitted: "Not submitted",
  pending: "Pending",
};

export function statusTone(status) {
  if (["active", "approved", "delivered"].includes(status)) return "good";
  if (["rejected"].includes(status)) return "bad";
  if (["dispatched", "ready", "in_transit", "out_for_delivery"].includes(status)) return "info";
  if (["hidden", "not_submitted"].includes(status)) return "mute";
  return "wait";
}

export function accountTone(user) {
  if (user.status === "active") return ["good", "Active"];
  if (user.kyc.status === "rejected") return ["bad", "KYC rejected"];
  if (user.kyc.status === "submitted") return ["wait", "KYC in review"];
  return ["wait", "KYC pending"];
}

// Product approval by GadgetBaba (approvalStatus in the vendor API doc).
export const approvalLabel = { approved: "Approved", pending: "In review", rejected: "Rejected" };
export const approvalTone = { approved: "good", pending: "wait", rejected: "bad" };

export const LOW_STOCK = 5;
