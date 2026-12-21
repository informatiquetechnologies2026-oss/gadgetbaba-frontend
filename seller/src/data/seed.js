// Category tree the seller picks from. The admin panel owns it (GET /categories, vendor API doc).
export const categoryTree = [
  { name: "Mobiles", subs: ["Smartphones", "Feature phones", "Refurbished"] },
  { name: "Laptops", subs: ["Thin and light", "Gaming laptops", "2-in-1"] },
  { name: "Tablets", subs: ["Android tablets", "iPad"] },
  { name: "Audio", subs: ["Headphones", "Wireless earbuds", "Speakers"] },
  { name: "Smart Watches", subs: ["Calling watches", "Fitness bands"] },
  { name: "TV & Appliances", subs: ["Smart TVs", "Streaming devices"] },
  { name: "Cameras", subs: ["Mirrorless", "Action cameras"] },
  { name: "Gaming", subs: ["Controllers", "Consoles"] },
  { name: "Accessories", subs: ["Chargers", "Cables", "Power banks", "Cases"] },
  { name: "Home & Lifestyle", subs: ["Smart home", "Lighting"] },
];

export const categories = categoryTree.map((item) => item.name);

export function subCategoriesOf(category) {
  return categoryTree.find((item) => item.name === category)?.subs || [];
}

export const partners = ["Delhivery", "Blue Dart", "DTDC", "Xpressbees"];

// Courier steps after the seller dispatches. GadgetBaba logistics (admin) or the courier
// webhook moves these; the seller only follows them.
export const deliverySteps = ["dispatched", "in_transit", "out_for_delivery", "delivered"];

const approvedUser = {
  name: "Riya Kapoor",
  email: "seller@gadgetbaba.test",
  phone: "9810011122",
  phoneVerified: true,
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
  phoneVerified: true,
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
  phoneVerified: true,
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

const product = (id, name, brand, category, subCategory, price, mrp, qty, weight, dimensions, description, status, approval, reason = "") => ({
  id, name, brand, category, subCategory, price, mrp, qty, weight, dimensions, description, images: [], status, approval, reason,
});

const event = (status, note, at) => ({ status, note, at });

export const demoShops = {
  "seller@gadgetbaba.test": {
    user: approvedUser,
    products: [
      product("p1001", "Apple iPhone 15 128GB", "Apple", "Mobiles", "Smartphones", 65499, 79900, 12, "171 g", "15 x 7 x 1 cm", "Midnight, 128GB, one year brand warranty.", "active", "approved"),
      product("p1002", "Sony WH-CH520", "Sony", "Audio", "Headphones", 3999, 5990, 40, "147 g", "17 x 16 x 7 cm", "Wireless on-ear headphones, 50 hour battery.", "active", "approved"),
      product("p1003", "boAt Wave Call Plus", "boAt", "Smart Watches", "Calling watches", 1499, 7990, 80, "45 g", "4 x 4 x 1 cm", "Bluetooth calling smartwatch.", "active", "approved"),
      product("p1004", "Anker 20W Charger", "Anker", "Accessories", "Chargers", 999, 1499, 3, "60 g", "4 x 4 x 3 cm", "USB-C fast charger.", "active", "approved"),
      product("p1005", "Mi 4K TV Stick", "Xiaomi", "TV & Appliances", "Streaming devices", 3499, 4999, 0, "40 g", "9 x 3 x 1 cm", "Streaming stick. Out of stock until the next lot.", "hidden", "approved"),
      product("p1006", "Noise ColorFit Pro 5", "Noise", "Smart Watches", "Fitness bands", 2499, 7999, 30, "55 g", "5 x 4 x 1 cm", "AMOLED display, 7 day battery.", "hidden", "pending"),
      product("p1007", "realme Buds T300", "realme", "Audio", "Wireless earbuds", 3249, 4499, 25, "45 g", "6 x 5 x 3 cm", "ANC earbuds, 40 hour playback.", "hidden", "rejected", "Photos carry another store's watermark. Upload your own product photos."),
    ],
    orders: [
      { id: "GB44120", placed: "19 Dec 2026", customer: "Neel Sharma", phone: "9811122233", address: "14 Hauz Khas, New Delhi 110016", payment: "Razorpay", status: "placed", partner: "", awb: "", items: [{ name: "Apple iPhone 15 128GB", qty: 1, price: 65499 }], tracking: [] },
      { id: "GB44108", placed: "18 Dec 2026", customer: "Aisha Khan", phone: "9822233344", address: "88 Banjara Hills, Hyderabad 500034", payment: "PhonePe", status: "processing", partner: "", awb: "", items: [{ name: "Sony WH-CH520", qty: 1, price: 3999 }], tracking: [] },
      { id: "GB44091", placed: "17 Dec 2026", customer: "Vikram Rao", phone: "9833344455", address: "5 MG Road, Bengaluru 560001", payment: "Razorpay", status: "ready", partner: "", awb: "", items: [{ name: "boAt Wave Call Plus", qty: 2, price: 1499 }], tracking: [] },
      {
        id: "GB44002", placed: "15 Dec 2026", customer: "Meera Iyer", phone: "9844455566", address: "21 Boat Club, Chennai 600028", payment: "Razorpay", status: "in_transit", partner: "Delhivery", awb: "GBDL10221",
        items: [{ name: "Anker 20W Charger", qty: 2, price: 999 }],
        tracking: [
          event("dispatched", "Picked up from Baba Gadgets, New Delhi", "16 Dec 2026, 11:20"),
          event("in_transit", "Arrived at Delhivery hub, Gurugram", "16 Dec 2026, 21:05"),
          event("in_transit", "Left hub for Chennai", "17 Dec 2026, 06:40"),
        ],
      },
      {
        id: "GB43980", placed: "13 Dec 2026", customer: "Rohan Gupta", phone: "9855512345", address: "7 Park Street, Kolkata 700016", payment: "PhonePe", status: "out_for_delivery", partner: "Blue Dart", awb: "GBBD90122",
        items: [{ name: "boAt Wave Call Plus", qty: 1, price: 1499 }],
        tracking: [
          event("dispatched", "Picked up from Baba Gadgets, New Delhi", "14 Dec 2026, 10:00"),
          event("in_transit", "Reached Kolkata hub", "16 Dec 2026, 18:30"),
          event("out_for_delivery", "Out for delivery with the courier", "17 Dec 2026, 09:15"),
        ],
      },
      {
        id: "GB43910", placed: "08 Dec 2026", customer: "Aarav Sharma", phone: "9876543210", address: "42 Green Park, New Delhi 110016", payment: "PhonePe", status: "delivered", partner: "Blue Dart", awb: "GBBD88310",
        items: [{ name: "Sony WH-CH520", qty: 1, price: 3999 }],
        tracking: [
          event("dispatched", "Picked up from Baba Gadgets, New Delhi", "09 Dec 2026, 12:00"),
          event("in_transit", "Reached Delhi South hub", "09 Dec 2026, 19:40"),
          event("out_for_delivery", "Out for delivery", "10 Dec 2026, 09:05"),
          event("delivered", "Delivered, received by Aarav", "10 Dec 2026, 13:22"),
        ],
      },
    ],
  },
  "pending@gadgetbaba.test": { user: pendingUser, products: [], orders: [] },
  "rejected@gadgetbaba.test": { user: rejectedUser, products: [], orders: [] },
};
