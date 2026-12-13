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
  if (["dispatched", "ready"].includes(status)) return "info";
  if (["hidden", "not_submitted"].includes(status)) return "mute";
  return "wait";
}

export function accountTone(user) {
  if (user.status === "active") return ["good", "Active"];
  if (user.kyc.status === "rejected") return ["bad", "KYC rejected"];
  if (user.kyc.status === "submitted") return ["wait", "KYC in review"];
  return ["wait", "KYC pending"];
}
