import { ROLES } from "./roles";

export const partners = ["Delhivery", "Blue Dart", "DTDC", "Xpressbees"];

export const statuses = ["placed", "processing", "ready", "dispatched", "in_transit", "delivered", "cancelled"];

export function seedState() {
  return {
    session: null,
    access: Object.fromEntries(ROLES.filter((role) => role.id !== "super").map((role) => [role.id, [...role.menus]])),
    settings: { commission: 8, supportEmail: "info@smartinfotechnology.com", cod: false },
    templates: [
      { id: "order", name: "Order confirmation", subject: "Your GadgetBaba order is confirmed" },
      { id: "dispatch", name: "Dispatch update", subject: "Your order is on the way" },
      { id: "delivery", name: "Delivered", subject: "Your order was delivered" },
    ],
    customers: [
      { id: "c1", name: "Aarav Sharma", phone: "9876543210", city: "New Delhi", orders: 4, spent: 82498, active: true },
      { id: "c2", name: "Neel Sharma", phone: "9811122233", city: "New Delhi", orders: 1, spent: 65499, active: true },
      { id: "c3", name: "Aisha Khan", phone: "9822233344", city: "Hyderabad", orders: 2, spent: 7498, active: true },
      { id: "c4", name: "Vikram Rao", phone: "9833344455", city: "Bengaluru", orders: 3, spent: 12990, active: true },
      { id: "c5", name: "Meera Iyer", phone: "9844455566", city: "Chennai", orders: 1, spent: 1998, active: true },
      { id: "c6", name: "Farhan Qureshi", phone: "9855566677", city: "Lucknow", orders: 0, spent: 0, active: false },
    ],
    vendors: [
      { id: "v1", business: "Baba Gadgets", owner: "Riya Kapoor", city: "New Delhi", phone: "9810011122", executive: "Neha Sharma", account: "active", kyc: "approved", pan: "ABCDE1234F", bank: "HDFC Bank", accountNo: "502000441221", ifsc: "HDFC0001234", doc: "gst-certificate.pdf", note: "Verified on 12 Oct 2026." },
      { id: "v2", business: "North Circuit", owner: "Aman Joshi", city: "Chandigarh", phone: "9811010101", executive: "Neha Sharma", account: "active", kyc: "approved", pan: "BBBBB2222B", bank: "SBI", accountNo: "30112233445", ifsc: "SBIN0000456", doc: "pan-aman.pdf", note: "" },
      { id: "v3", business: "Pixel House", owner: "Sana Qureshi", city: "Jaipur", phone: "9900001122", executive: "Kabir Singh", account: "inactive", kyc: "submitted", pan: "CCCCC3333C", bank: "Axis Bank", accountNo: "91827364501", ifsc: "UTIB0000123", doc: "gst-pixel.pdf", note: "Waiting for review." },
      { id: "v4", business: "Wave Retail", owner: "Dev Patel", city: "Ahmedabad", phone: "9810099001", executive: "Kabir Singh", account: "inactive", kyc: "rejected", pan: "QWERT9876L", bank: "ICICI Bank", accountNo: "004401552211", ifsc: "ICIC0000044", doc: "gst-blurry.jpg", note: "GST certificate is unreadable." },
      { id: "v5", business: "Metro Audio", owner: "Leela Menon", city: "Kochi", phone: "9847002211", executive: "Neha Sharma", account: "inactive", kyc: "approved", pan: "DDDDD4444D", bank: "Federal Bank", accountNo: "14550022881", ifsc: "FDRL0001455", doc: "gst-metro.pdf", note: "Paused by account team." },
    ],
    categories: [
      { id: "mobiles", name: "Mobiles" },
      { id: "laptops", name: "Laptops" },
      { id: "tablets", name: "Tablets" },
      { id: "audio", name: "Audio" },
      { id: "smart-watches", name: "Smart Watches" },
      { id: "tv", name: "TV & Appliances" },
      { id: "cameras", name: "Cameras" },
      { id: "gaming", name: "Gaming" },
      { id: "accessories", name: "Accessories" },
      { id: "home-lifestyle", name: "Home & Lifestyle" },
    ],
    products: [
      { id: "pr1", name: "Apple iPhone 15 128GB", vendor: "Baba Gadgets", category: "Mobiles", price: 65499, qty: 12, status: "active" },
      { id: "pr2", name: "Sony WH-CH520", vendor: "Baba Gadgets", category: "Audio", price: 3999, qty: 40, status: "active" },
      { id: "pr3", name: "boAt Wave Call Plus", vendor: "North Circuit", category: "Smart Watches", price: 1499, qty: 80, status: "active" },
      { id: "pr4", name: "MacBook Air M3", vendor: "North Circuit", category: "Laptops", price: 89999, qty: 6, status: "pending" },
      { id: "pr5", name: "Noise ColorFit Pro", vendor: "Pixel House", category: "Smart Watches", price: 2499, qty: 30, status: "pending" },
      { id: "pr6", name: "Anker 20W Charger", vendor: "Baba Gadgets", category: "Accessories", price: 999, qty: 120, status: "active" },
      { id: "pr7", name: "Canon EOS R50", vendor: "Metro Audio", category: "Cameras", price: 61999, qty: 4, status: "rejected" },
      { id: "pr8", name: "Mi 4K TV Stick", vendor: "Wave Retail", category: "TV & Appliances", price: 3499, qty: 0, status: "inactive" },
    ],
    orders: [
      { id: "GB10421", placed: "30 Oct 2026", customer: "Aarav Sharma", vendor: "Baba Gadgets", city: "New Delhi", payment: "Razorpay", total: 65499, status: "in_transit", partner: "Delhivery", awb: "GBDL82911", items: [{ name: "Apple iPhone 15 128GB", qty: 1, price: 65499 }] },
      { id: "GB10302", placed: "12 Oct 2026", customer: "Aarav Sharma", vendor: "North Circuit", city: "New Delhi", payment: "PhonePe", total: 3999, status: "delivered", partner: "Blue Dart", awb: "GBBD22011", items: [{ name: "Sony WH-CH520", qty: 1, price: 3999 }] },
      { id: "GB44120", placed: "31 Oct 2026", customer: "Neel Sharma", vendor: "Baba Gadgets", city: "New Delhi", payment: "Razorpay", total: 65499, status: "placed", partner: "", awb: "", items: [{ name: "Apple iPhone 15 128GB", qty: 1, price: 65499 }] },
      { id: "GB44108", placed: "30 Oct 2026", customer: "Aisha Khan", vendor: "Baba Gadgets", city: "Hyderabad", payment: "PhonePe", total: 3999, status: "processing", partner: "", awb: "", items: [{ name: "Sony WH-CH520", qty: 1, price: 3999 }] },
      { id: "GB44091", placed: "29 Oct 2026", customer: "Vikram Rao", vendor: "North Circuit", city: "Bengaluru", payment: "Razorpay", total: 2998, status: "ready", partner: "", awb: "", items: [{ name: "boAt Wave Call Plus", qty: 2, price: 1499 }] },
      { id: "GB43880", placed: "20 Oct 2026", customer: "Meera Iyer", vendor: "Metro Audio", city: "Chennai", payment: "Razorpay", total: 1998, status: "cancelled", partner: "", awb: "", items: [{ name: "Anker 20W Charger", qty: 2, price: 999 }] },
    ],
    affiliates: [
      { id: "a1", name: "User 3210", code: "GBUSER", rate: 3, clicks: 128, orders: 6, commission: 2140, status: "active" },
      { id: "a2", name: "Neha Shares", code: "GBNEHA", rate: 3, clicks: 54, orders: 2, commission: 640, status: "active" },
      { id: "a3", name: "Old Link", code: "GBOLD1", rate: 2, clicks: 11, orders: 0, commission: 0, status: "paused" },
    ],
    onboarding: [
      { id: "o1", name: "Neha Sharma", month: "Nov 2026", assigned: 6, submitted: 5, activated: 4 },
      { id: "o2", name: "Kabir Singh", month: "Nov 2026", assigned: 4, submitted: 2, activated: 0 },
    ],
    team: [],
  };
}
