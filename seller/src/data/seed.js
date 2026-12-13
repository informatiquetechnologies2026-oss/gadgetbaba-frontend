export const categories = [
  "Mobiles",
  "Laptops",
  "Tablets",
  "Audio",
  "Smart Watches",
  "TV & Appliances",
  "Cameras",
  "Gaming",
  "Accessories",
  "Home & Lifestyle",
];

export const partners = ["Delhivery", "Blue Dart", "DTDC", "Xpressbees"];

const approvedUser = {
  name: "Riya Kapoor",
  email: "seller@gadgetbaba.test",
  phone: "9810011122",
  business: "Baba Gadgets",
  gst: "07AABCU9603R1ZM",
  city: "New Delhi",
  status: "active",
  kyc: {
    status: "approved",
    pan: "ABCDE1234F",
    bank: "HDFC Bank",
    account: "502000441221",
    ifsc: "HDFC0001234",
    doc: "gst-certificate.pdf",
    note: "Verified on 12 Oct 2026.",
  },
};

const pendingUser = {
  name: "Kabir Sethi",
  email: "pending@gadgetbaba.test",
  phone: "9900001122",
  business: "Pixel Draft",
  gst: "",
  city: "Jaipur",
  status: "pending",
  kyc: { status: "not_submitted", pan: "", bank: "", account: "", ifsc: "", doc: "", note: "" },
};

const rejectedUser = {
  name: "Dev Patel",
  email: "rejected@gadgetbaba.test",
  phone: "9810099001",
  business: "Wave Retail",
  gst: "24AABCW1234P1Z5",
  city: "Ahmedabad",
  status: "pending",
  kyc: {
    status: "rejected",
    pan: "QWERT9876L",
    bank: "ICICI Bank",
    account: "004401552211",
    ifsc: "ICIC0000044",
    doc: "gst-blurry.jpg",
    note: "GST certificate is unreadable. Upload a clearer copy.",
  },
};

export const demoShops = {
  "seller@gadgetbaba.test": {
    user: approvedUser,
    products: [
      { id: "p1001", name: "Apple iPhone 15 128GB", brand: "Apple", category: "Mobiles", price: 65499, mrp: 79900, qty: 12, weight: "171 g", dimensions: "15 x 7 x 1 cm", description: "Midnight, 128GB, one year brand warranty.", image: "iphone-15.jpg", status: "active" },
      { id: "p1002", name: "Sony WH-CH520", brand: "Sony", category: "Audio", price: 3999, mrp: 5990, qty: 40, weight: "147 g", dimensions: "17 x 16 x 7 cm", description: "Wireless on-ear headphones, 50 hour battery.", image: "sony-ch520.jpg", status: "active" },
      { id: "p1003", name: "boAt Wave Call Plus", brand: "boAt", category: "Smart Watches", price: 1499, mrp: 7990, qty: 80, weight: "45 g", dimensions: "4 x 4 x 1 cm", description: "Bluetooth calling smartwatch.", image: "boat-wave.jpg", status: "active" },
      { id: "p1004", name: "Anker 20W Charger", brand: "Anker", category: "Accessories", price: 999, mrp: 1499, qty: 120, weight: "60 g", dimensions: "4 x 4 x 3 cm", description: "USB-C fast charger.", image: "anker-20w.jpg", status: "active" },
      { id: "p1005", name: "Mi 4K TV Stick", brand: "Xiaomi", category: "TV & Appliances", price: 3499, mrp: 4999, qty: 0, weight: "40 g", dimensions: "9 x 3 x 1 cm", description: "Streaming stick. Out of stock until the next lot.", image: "mi-stick.jpg", status: "hidden" },
    ],
    orders: [
      { id: "GB44120", placed: "31 Oct 2026", customer: "Neel Sharma", phone: "9811122233", address: "14 Hauz Khas, New Delhi 110016", payment: "Razorpay", status: "placed", partner: "", awb: "", items: [{ name: "Apple iPhone 15 128GB", qty: 1, price: 65499 }] },
      { id: "GB44108", placed: "30 Oct 2026", customer: "Aisha Khan", phone: "9822233344", address: "88 Banjara Hills, Hyderabad 500034", payment: "PhonePe", status: "processing", partner: "", awb: "", items: [{ name: "Sony WH-CH520", qty: 1, price: 3999 }] },
      { id: "GB44091", placed: "29 Oct 2026", customer: "Vikram Rao", phone: "9833344455", address: "5 MG Road, Bengaluru 560001", payment: "Razorpay", status: "ready", partner: "", awb: "", items: [{ name: "boAt Wave Call Plus", qty: 2, price: 1499 }] },
      { id: "GB44002", placed: "26 Oct 2026", customer: "Meera Iyer", phone: "9844455566", address: "21 Boat Club, Chennai 600028", payment: "Razorpay", status: "dispatched", partner: "Delhivery", awb: "GBDL10221", items: [{ name: "Anker 20W Charger", qty: 2, price: 999 }] },
      { id: "GB43910", placed: "18 Oct 2026", customer: "Aarav Sharma", phone: "9876543210", address: "42 Green Park, New Delhi 110016", payment: "PhonePe", status: "delivered", partner: "Blue Dart", awb: "GBBD88310", items: [{ name: "Sony WH-CH520", qty: 1, price: 3999 }] },
    ],
  },
  "pending@gadgetbaba.test": { user: pendingUser, products: [], orders: [] },
  "rejected@gadgetbaba.test": { user: rejectedUser, products: [], orders: [] },
};
