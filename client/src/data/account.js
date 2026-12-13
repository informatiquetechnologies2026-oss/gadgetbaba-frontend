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
};

export function statusLabel(status) {
  return statusLabels[status] || status;
}

export const seedOrders = [
  {
    id: "GB10421",
    placedOn: "18 Oct 2026",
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
    placedOn: "02 Oct 2026",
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

export const referredOrders = [
  { id: "GB99102", date: "02 Oct 2026", item: "Apple iPhone 15", amount: 57999, commission: 1740, status: "Delivered" },
  { id: "GB99188", date: "18 Oct 2026", item: "Sony WH-CH520", amount: 2999, commission: 90, status: "In Transit" },
];
