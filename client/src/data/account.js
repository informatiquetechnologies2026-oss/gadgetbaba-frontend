import { photos } from "./photos";

export const seedAddresses = [
  {
    id: "addr-home",
    label: "Home",
    name: "Aarav Sharma",
    phone: "9876543210",
    line: "42, Green Park",
    city: "New Delhi",
    state: "Delhi",
    pin: "110016",
  },
];

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 3600 * 1000);
}

function dayLabel(date) {
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// Returns are allowed for 7 days after delivery (customer API doc, decision 3).
export const RETURN_DAYS = 7;

export const returnReasons = [
  ["defective", "Item is defective or not working"],
  ["damaged", "Arrived damaged"],
  ["wrong_item", "Wrong item sent"],
  ["not_as_described", "Not as described"],
  ["changed_mind", "No longer needed"],
];

export const returnSteps = [
  { id: "requested", label: "Requested" },
  { id: "approved", label: "Approved" },
  { id: "picked_up", label: "Picked up" },
  { id: "refunded", label: "Refunded" },
];

export function returnWindowEnds(order) {
  if (!order.deliveredOn) return null;
  return new Date(new Date(order.deliveredOn).getTime() + RETURN_DAYS * 24 * 3600 * 1000);
}

export const orderSteps = [
  { id: "placed", label: "Placed" },
  { id: "processing", label: "Processing" },
  { id: "ready", label: "Ready for Dispatch" },
  { id: "dispatched", label: "Dispatched" },
  { id: "in_transit", label: "In Transit" },
  { id: "delivered", label: "Delivered" },
];

export const statusLabels = {
  placed: "Placed",
  processing: "Processing",
  ready: "Ready for Dispatch",
  dispatched: "Dispatched",
  in_transit: "In Transit",
  delivered: "Delivered",
  cancel_requested: "Cancel requested",
  cancelled: "Cancelled",
  return_requested: "Return requested",
  returned: "Returned",
};

export function statusLabel(status) {
  return statusLabels[status] || status;
}

export const seedOrders = [
  {
    id: "GB10421",
    placedOn: dayLabel(daysAgo(2)),
    status: "in_transit",
    payment: "Razorpay",
    couponCode: "",
    subtotal: 57999,
    savings: 21901,
    discount: 0,
    total: 57999,
    partner: "Delhivery",
    awb: "GBDL82911",
    address: seedAddresses[0],
    items: [
      {
        id: "iphone-15",
        name: "Apple iPhone 15 (128GB)",
        detail: "Black | 128GB",
        price: 57999,
        mrp: 79900,
        qty: 1,
        image: photos.iphoneDark,
      },
    ],
  },
  {
    id: "GB10302",
    placedOn: dayLabel(daysAgo(8)),
    deliveredOn: daysAgo(3).toISOString(),
    status: "delivered",
    payment: "PhonePe",
    couponCode: "BABA500",
    subtotal: 7498,
    savings: 4000,
    discount: 500,
    total: 6998,
    partner: "Blue Dart",
    awb: "GBBD11092",
    address: seedAddresses[0],
    items: [
      {
        id: "sony-wh",
        name: "Sony WH-CH520",
        detail: "Black",
        price: 2999,
        mrp: 4999,
        qty: 1,
        image: photos.headphones,
      },
      {
        id: "boat-wave",
        name: "boAt Wave Call Plus",
        detail: "Active Black",
        price: 4499,
        mrp: 6999,
        qty: 1,
        image: photos.watch,
      },
    ],
  },
];

seedOrders.push({
  id: "GB10188",
  placedOn: dayLabel(daysAgo(45)),
  deliveredOn: daysAgo(40).toISOString(),
  status: "returned",
  payment: "Razorpay",
  couponCode: "",
  subtotal: 1399,
  savings: 1600,
  discount: 0,
  total: 1399,
  partner: "Delhivery",
  awb: "GBDL70112",
  address: seedAddresses[0],
  items: [{ id: "airdopes-141", name: "boAt Airdopes 141", detail: "Bold Black", price: 1399, mrp: 2999, qty: 1, image: photos.airdopes }],
  returnRequest: {
    id: "RT-2026-0003",
    itemIds: ["airdopes-141"],
    reason: "defective",
    comments: "Right earbud does not charge.",
    status: "refunded",
    requestedOn: dayLabel(daysAgo(38)),
    refundAmount: 1399,
    refundNote: "Refunded to the original payment method.",
  },
});

export const referredOrders = [
  { id: "GB99102", date: "02 Oct 2026", item: "Apple iPhone 15", amount: 57999, commission: 2900, status: "Approved" },
  { id: "GB99188", date: "18 Oct 2026", item: "Sony WH-CH520", amount: 2999, commission: 150, status: "Pending" },
];
