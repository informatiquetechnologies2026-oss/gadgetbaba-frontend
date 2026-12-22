// Demo data for the in-browser mock of the vendor API (vendor-api.json v1.0.0).
// Field names follow the spec: Product.title / sellingPrice / weightGrams / dimensionsCm,
// sub-order items[].title / unitPrice / totalPrice, statusHistory[].timestamp and role.
const KEY = "gadgetbaba-seller-mock-v1";

export const id = (n) => `65f1a2b3c4d5${String(n).padStart(12, "0")}`;
const at = (day, hour = 10) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00.000Z`).toISOString();

export function oid() {
  const random = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return (Date.now().toString(16) + random).slice(0, 24);
}

function seed() {
  const user = (n, name, email, phone, day, extra = {}) => ({ _id: id(n), name, email, phone, roleType: "vendor", isActive: true, phoneVerified: true, emailVerified: true, createdAt: at(day), ...extra });
  const address = (line1, city, state, pincode) => ({ line1, line2: "", city, state, pincode });
  const vendor = (n, userN, storeName, businessName, kycStatus, isStoreActive, day, extra = {}) => ({
    _id: id(n), userId: id(userN), storeName, businessName, storeLogo: "", supportEmail: "", supportPhone: "",
    businessAddress: null, pickupAddress: null, gstin: "", pan: "", bankAccount: null,
    kycStatus, kycRemarks: "", kycReviewedAt: null, kycDocuments: [], kycHistory: [],
    isStoreActive, onboardedByExecutiveId: id(3), createdAt: at(day), ...extra,
  });
  const product = (n, title, sku, brand, categoryN, subN, sellingPrice, mrp, stock, weightGrams, dims, description, status, approvalStatus, extra = {}) => ({
    _id: id(n), vendorId: id(301), title, sku, brand, description, categoryId: id(categoryN), subCategoryId: subN ? id(subN) : null,
    sellingPrice, mrp, stock, lowStockThreshold: 5, weightGrams, dimensionsCm: { length: dims[0], width: dims[1], height: dims[2] },
    specifications: [{ key: "Warranty", value: "1 year" }], images: [], status, approvalStatus, rejectionReason: "", statusReason: "",
    statusChangedBy: null, changedFields: [], isDeleted: false, createdAt: at("2026-11-01"), updatedAt: at("2026-11-01"), ...extra,
  });
  const ship = (fullName, phone, line1, city, state, pincode) => ({ fullName, phone, line1, line2: "", city, state, pincode, country: "India" });
  const line = (productN, title, quantity, unitPrice, weightGrams) => ({ productId: id(productN), title, quantity, unitPrice, totalPrice: quantity * unitPrice, image: "", weightGrams });
  const history = (steps, day) => steps.map(([status, role, note = ""], index) => ({ status, role, note, timestamp: new Date(new Date(at(day)).getTime() + index * 9 * 3600 * 1000).toISOString() }));
  const sub = (n, orderNumber, day, items, orderStatus, shippingAddress, steps, extra = {}) => ({
    _id: id(n), vendorId: id(301), orderNumber, createdAt: at(day), paymentStatus: "paid", items,
    subTotal: items.reduce((sum, item) => sum + item.totalPrice, 0), orderStatus, shippingAddress,
    package: null, deliveryPartnerId: null, trackingNumber: "", trackingUrl: "", cancellationReason: "",
    statusHistory: history(steps, day), ...extra,
  });
  const done = [["received", "system"], ["processing", "vendor"], ["ready_for_dispatch", "vendor"], ["partner_assigned", "vendor"], ["dispatched", "vendor"]];

  return {
    users: [
      { _id: id(3), name: "Neha Sharma", email: "onboard@gadgetbaba.com", phone: "+919810000003", roleType: "sub_admin", isActive: true },
      user(31, "Riya Kapoor", "seller@gadgetbaba.test", "+919810011122", "2026-03-14"),
      user(33, "Kabir Sethi", "pending@gadgetbaba.test", "+919900001122", "2026-12-02", { emailVerified: false }),
      user(34, "Dev Patel", "rejected@gadgetbaba.test", "+919810099001", "2026-11-12"),
      user(35, "Leela Menon", "correction@gadgetbaba.test", "+919847002211", "2026-11-20"),
    ],
    vendorProfiles: [
      vendor(301, 31, "Baba Gadgets", "Baba Gadgets Pvt Ltd", "approved", true, "2026-03-14", {
        supportEmail: "help@babagadgets.in", supportPhone: "+919810011122",
        businessAddress: address("12 Nehru Place", "New Delhi", "Delhi", "110019"),
        pickupAddress: { contactName: "Riya Kapoor", phone: "+919810011122", ...address("Shop 4, Gaffar Market", "New Delhi", "Delhi", "110005") },
        gstin: "07ABCDE1234F1Z5", pan: "ABCDE1234F",
        bankAccount: { accountHolderName: "Baba Gadgets Pvt Ltd", bankName: "HDFC Bank", ifsc: "HDFC0001234", accountNumber: "502000441221" },
        kycRemarks: "GSTIN, PAN and cancelled cheque verified.", kycReviewedAt: at("2026-03-16"),
        kycDocuments: [
          { _id: id(3011), docType: "pan_card", s3Key: "kyc/301/pan.pdf", url: "", fileName: "pan.pdf" },
          { _id: id(3012), docType: "gst_certificate", s3Key: "kyc/301/gst.pdf", url: "", fileName: "gst-certificate.pdf" },
          { _id: id(3013), docType: "cancelled_cheque", s3Key: "kyc/301/cheque.jpg", url: "", fileName: "cheque.jpg" },
        ],
        kycHistory: [
          { status: "pending", remarks: "Submitted for review", by: "vendor", timestamp: at("2026-03-15") },
          { status: "approved", remarks: "GSTIN, PAN and cancelled cheque verified.", by: "Imran Ali", timestamp: at("2026-03-16") },
        ],
      }),
      vendor(303, 33, "Pixel Draft", "Pixel Draft", "not_submitted", false, "2026-12-02"),
      vendor(304, 34, "Wave Retail", "Wave Retail", "rejected", false, "2026-11-12", {
        gstin: "24AABCW1234P1Z5", pan: "AABCW1234P",
        bankAccount: { accountHolderName: "Wave Retail", bankName: "ICICI Bank", ifsc: "ICIC0000044", accountNumber: "004401552211" },
        kycRemarks: "GST certificate is unreadable. Upload a clearer copy.", kycReviewedAt: at("2026-11-14"),
        kycDocuments: [{ _id: id(3041), docType: "gst_certificate", s3Key: "kyc/304/gst.jpg", url: "", fileName: "gst-blurry.jpg" }],
        kycHistory: [
          { status: "pending", remarks: "Submitted for review", by: "vendor", timestamp: at("2026-11-13") },
          { status: "rejected", remarks: "GST certificate is unreadable. Upload a clearer copy.", by: "Imran Ali", timestamp: at("2026-11-14") },
        ],
      }),
      vendor(305, 35, "Metro Audio", "Metro Audio Co", "correction_required", false, "2026-11-20", {
        gstin: "32DDDDD4444D1Z9", pan: "DDDDD4444D",
        bankAccount: { accountHolderName: "Metro Audio Co", bankName: "HDFC Bank", ifsc: "HDFC0001234", accountNumber: "50100224821" },
        kycRemarks: "Upload a clearer cancelled cheque.", kycReviewedAt: at("2026-11-22"),
        kycDocuments: [
          { _id: id(3051), docType: "pan_card", s3Key: "kyc/305/pan.pdf", url: "", fileName: "pan.pdf" },
          { _id: id(3052), docType: "gst_certificate", s3Key: "kyc/305/gst.pdf", url: "", fileName: "gst.pdf" },
          { _id: id(3053), docType: "cancelled_cheque", s3Key: "kyc/305/cheque.jpg", url: "", fileName: "cheque-dark.jpg" },
        ],
        kycHistory: [
          { status: "pending", remarks: "Submitted for review", by: "vendor", timestamp: at("2026-11-21") },
          { status: "correction_required", remarks: "Upload a clearer cancelled cheque.", by: "Imran Ali", timestamp: at("2026-11-22") },
        ],
      }),
    ],
    categories: [
      [401, "Mobiles", null, 8], [411, "Smartphones", 401, 8], [415, "Feature phones", 401, 8],
      [402, "Laptops", null, 6], [416, "Thin and light", 402, 6], [417, "Gaming laptops", 402, 6],
      [403, "Audio", null, 12], [413, "Headphones", 403, 12], [412, "Wireless Earbuds", 403, 12], [418, "Speakers", 403, 12],
      [404, "Smart Watches", null, 10], [419, "Calling watches", 404, 10], [420, "Fitness bands", 404, 10],
      [405, "Accessories", null, 15], [414, "Chargers", 405, 15], [421, "Cables", 405, 15], [422, "Power banks", 405, 15],
      [407, "TV & Appliances", null, 8], [423, "Streaming devices", 407, 8],
    ].map(([n, name, parent, commissionPercent]) => ({
      _id: id(n), name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), parentId: parent ? id(parent) : null, commissionPercent, isActive: true,
    })),
    products: [
      product(501, "Apple iPhone 15 128GB", "BG-IP15-128", "Apple", 401, 411, 65499, 79900, 12, 171, [15, 7, 1], "Midnight, 128GB, one year brand warranty.", "active", "approved"),
      product(502, "Sony WH-CH520 Wireless Headphones", "BG-SONY-CH520", "Sony", 403, 413, 3999, 5990, 40, 147, [20, 17, 7], "Wireless on-ear headphones with 50-hour battery and quick charge.", "active", "approved"),
      product(503, "boAt Wave Call Plus", "BG-BOAT-WCP", "boAt", 404, 419, 1499, 7990, 80, 45, [4, 4, 1], "Bluetooth calling smartwatch with 1.83 inch display.", "active", "approved"),
      product(506, "Anker 20W USB-C Charger", "BG-ANK-20W", "Anker", 405, 414, 999, 1499, 3, 60, [4, 4, 3], "USB-C fast charger for phones and tablets.", "active", "approved"),
      product(508, "Mi 4K TV Stick", "BG-MI-4K", "Xiaomi", 407, 423, 3499, 4999, 0, 40, [9, 3, 1], "4K streaming stick with Google TV.", "inactive", "approved"),
      product(509, "Noise ColorFit Pro 5", "BG-NOISE-CP5", "Noise", 404, 420, 2499, 7999, 30, 55, [5, 4, 1], "AMOLED display, 7 day battery life.", "draft", "pending"),
      product(510, "realme Buds T300", "BG-RLM-T300", "realme", 403, 412, 3249, 4499, 25, 45, [6, 5, 3], "ANC earbuds with 40 hour playback.", "inactive", "rejected", { rejectionReason: "Photos carry another store's watermark. Upload your own product photos." }),
    ],
    deliveryPartners: [
      { _id: id(601), name: "Delhivery Surface", code: "DELHIVERY", trackingUrlTemplate: "https://www.delhivery.com/track/package/{{trackingNumber}}", isActive: true },
      { _id: id(603), name: "Blue Dart", code: "BLUEDART", trackingUrlTemplate: "https://www.bluedart.com/tracking/{{trackingNumber}}", isActive: true },
      { _id: id(604), name: "DTDC", code: "DTDC", trackingUrlTemplate: "https://www.dtdc.in/tracking/{{trackingNumber}}", isActive: true },
    ],
    subOrders: [
      sub(811, "GB-2026-10440", "2026-12-19", [line(501, "Apple iPhone 15 128GB", 1, 65499, 171)], "received", ship("Neel Sharma", "+919811122233", "14 Hauz Khas", "New Delhi", "Delhi", "110016"), [["received", "system"]]),
      sub(812, "GB-2026-10436", "2026-12-18", [line(502, "Sony WH-CH520 Wireless Headphones", 1, 3999, 147)], "processing", ship("Aisha Khan", "+919822233344", "88 Banjara Hills", "Hyderabad", "Telangana", "500034"), [["received", "system"], ["processing", "vendor"]]),
      sub(813, "GB-2026-10431", "2026-12-17", [line(503, "boAt Wave Call Plus", 2, 1499, 45)], "ready_for_dispatch", ship("Vikram Rao", "+919833344455", "5 MG Road", "Bengaluru", "Karnataka", "560001"), [["received", "system"], ["processing", "vendor"], ["ready_for_dispatch", "vendor"]], {
        package: { weightGrams: 250, lengthCm: 12, widthCm: 10, heightCm: 6, packageCount: 1 },
      }),
      sub(814, "GB-2026-10422", "2026-12-15", [line(506, "Anker 20W USB-C Charger", 2, 999, 60)], "in_transit", ship("Meera Iyer", "+919844455566", "21 Boat Club", "Chennai", "Tamil Nadu", "600028"),
        [...done, ["in_transit", "logistics", "Arrived at Delhivery hub, Gurugram"]], {
          package: { weightGrams: 200, lengthCm: 10, widthCm: 10, heightCm: 5, packageCount: 1 },
          deliveryPartnerId: id(601), trackingNumber: "GBDL10221", trackingUrl: "https://www.delhivery.com/track/package/GBDL10221",
        }),
      sub(815, "GB-2026-10398", "2026-12-08", [line(502, "Sony WH-CH520 Wireless Headphones", 1, 3999, 147)], "delivered", ship("Aarav Sharma", "+919876543210", "42 Green Park", "New Delhi", "Delhi", "110016"),
        [...done, ["in_transit", "logistics"], ["delivered", "logistics", "Received by Aarav"]], {
          package: { weightGrams: 400, lengthCm: 20, widthCm: 17, heightCm: 8, packageCount: 1 },
          deliveryPartnerId: id(603), trackingNumber: "GBBD88310", trackingUrl: "https://www.bluedart.com/tracking/GBBD88310",
        }),
      sub(816, "GB-2026-10377", "2026-11-20", [line(503, "boAt Wave Call Plus", 1, 1499, 45)], "cancelled", ship("Meera Pillai", "+919844455566", "21 Boat Club Road", "Chennai", "Tamil Nadu", "600028"),
        [["received", "system"], ["cancelled", "customer", "Ordered by mistake"]], { cancellationReason: "Ordered by mistake" }),
    ],
    categoryRequests: [
      { _id: id(701), vendorId: id(301), name: "VR Headsets", parentId: id(407), reason: "We stock Meta Quest and PlayStation VR headsets.", status: "pending", remarks: "", createdAt: at("2026-12-16") },
      { _id: id(702), vendorId: id(301), name: "Phone Covers", parentId: id(405), reason: "Cases for iPhone and Samsung phones.", status: "rejected", remarks: "Use Accessories → Cases once it is added next week.", createdAt: at("2026-12-01") },
    ],
    revokedTokens: [],
  };
}

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.users && saved?.subOrders) return saved;
  } catch {
    /* fall through to seed */
  }
  return seed();
}

export function save(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error("Browser storage is full. Remove some product photos or reset the demo data.");
  }
}

export function resetMock() {
  localStorage.removeItem(KEY);
}
