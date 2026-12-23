import { normalizePermissions } from "../../permissions";

// Demo data for the in-browser mock API. Field names follow admin-panel-api.json v1.1.0
// (Product.title/sellingPrice, MasterOrder.grandTotal, SubOrder items with unitPrice/totalPrice,
// statusHistory[].timestamp, VendorProfile.kycDocuments[]).
const KEY = "gadgetbaba-admin-mock-v5";

const id = (n) => `65f1a2b3c4d5${String(n).padStart(12, "0")}`;
const at = (day) => new Date(`${day}T10:00:00.000Z`).toISOString();

export function oid() {
  const random = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return (Date.now().toString(16) + random).slice(0, 24);
}

function grant(spec) {
  const result = {};
  for (const [module, flags] of Object.entries(spec)) {
    result[module] = { read: flags.includes("r"), create: flags.includes("c"), update: flags.includes("u"), delete: flags.includes("d") };
  }
  return normalizePermissions(result);
}

function seed() {
  const SUPER = id(1);
  const role = (n, name, description, permissions, day) => ({ _id: id(n), name, description, permissions: grant(permissions), createdAt: at(day), updatedAt: at(day) });
  const user = (n, name, email, phone, roleType, day, isActive = true) => ({ _id: id(n), name, email, phone, roleType, isActive, createdAt: at(day) });
  const docs = (n, pan, day) => [
    ["pan_card", `${pan.toLowerCase()}-pan.pdf`],
    ["gst_certificate", "gst-certificate.pdf"],
    ["cancelled_cheque", "cancelled-cheque.jpg"],
  ].map(([docType, file], index) => ({
    _id: id(n * 10 + index),
    docType,
    s3Key: `kyc/${id(n)}/${file}`,
    url: `https://files.example.com/kyc/${id(n)}/${file}`,
    createdAt: at(day),
    updatedAt: at(day),
  }));
  const vendor = (n, userN, storeName, businessName, gstin, pan, kycStatus, isStoreActive, execN, day, kycRemarks = "") => ({
    _id: id(n),
    userId: id(userN),
    storeName,
    businessName,
    gstin,
    pan,
    kycStatus,
    isStoreActive,
    onboardedByExecutiveId: execN ? id(execN) : null,
    kycRemarks,
    kycDocuments: kycStatus === "not_submitted" ? [] : docs(n, pan, day),
    createdAt: at(day),
  });
  const category = (n, name, parentN, commissionPercent, isActive = true) => ({
    _id: id(n),
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    parentId: parentN ? id(parentN) : null,
    image: "",
    isActive,
    commissionPercent,
    createdAt: at("2026-08-01"),
  });
  const product = (n, title, vendorN, catN, subN, sellingPrice, mrp, stock, status, approvalStatus, weightGrams, rejectionReason = "") => ({
    _id: id(n),
    title,
    sku: `GB-${n}`,
    description: `${title} sold on GadgetBaba with GST invoice and 7-day replacement.`,
    vendorId: id(vendorN),
    categoryId: id(catN),
    subCategoryId: subN ? id(subN) : null,
    sellingPrice,
    mrp,
    stock,
    weightGrams,
    dimensionsCm: { length: 20, width: 15, height: 8 },
    specifications: [{ key: "Warranty", value: "1 year" }],
    images: [],
    status,
    statusReason: "",
    approvalStatus,
    rejectionReason,
    isDeleted: false,
    createdAt: at("2026-11-01"),
  });
  const line = (productN, title, quantity, unitPrice, weightGrams) => ({ productId: id(productN), title, quantity, unitPrice, totalPrice: quantity * unitPrice, image: "", weightGrams });
  const history = (statuses, day) => statuses.map((status, index) => ({ status, note: "", timestamp: new Date(new Date(`${day}T10:00:00.000Z`).getTime() + index * 6 * 3600 * 1000).toISOString() }));
  const sub = (n, vendorN, items, orderStatus, day, path, partnerN = null, trackingNumber = "") => ({
    _id: id(n),
    vendorId: id(vendorN),
    items,
    subTotal: items.reduce((sum, item) => sum + item.totalPrice, 0),
    orderStatus,
    deliveryPartnerId: partnerN ? id(partnerN) : null,
    trackingNumber,
    trackingUrl: trackingNumber && partnerN === 601 ? `https://www.delhivery.com/track/package/${trackingNumber}` : "",
    statusHistory: history(path, day),
    cancellationReason: "",
  });
  const address = (fullName, phone, line1, city, state, pincode) => ({ fullName, phone, line1, line2: "", city, state, pincode, country: "India" });
  const order = (n, orderNumber, customerN, day, paymentGateway, paymentStatus, couponCode, shippingAddress, subOrders) => {
    const grandTotal = subOrders.reduce((sum, item) => sum + item.subTotal, 0);
    return {
      _id: id(n),
      orderNumber,
      customerId: id(customerN),
      couponCode,
      grandTotal,
      paymentGateway,
      paymentStatus,
      gatewayOrderId: `${paymentGateway === "razorpay" ? "order" : "MT"}_${orderNumber.replace(/\D/g, "")}`,
      gatewayPaymentId: ["paid", "refunded"].includes(paymentStatus) ? `${paymentGateway === "razorpay" ? "pay" : "T"}_${n}${orderNumber.slice(-4)}` : "",
      shippingAddress,
      subOrders,
      createdAt: at(day),
    };
  };

  const delhi = address("Aarav Sharma", "+919876543210", "42 Green Park", "New Delhi", "Delhi", "110016");

  return {
    systemConfig: { defaultVendorCommissionPercent: 10, defaultAffiliateCommissionPercent: 5, flatShippingRate: 50, freeShippingThreshold: 999, updatedAt: at("2026-10-01") },
    emailTemplates: [
      ["registration_confirmation", "Registration confirmation", "Welcome to GadgetBaba, {{name}}", "Hi {{name}}, your GadgetBaba account is ready."],
      ["order_confirmation", "Order confirmation", "Your GadgetBaba order {{orderNumber}} is confirmed", "Hi {{name}}, we have received order {{orderNumber}} for {{grandTotal}}."],
      ["payment_confirmation", "Payment confirmation", "Payment received for {{orderNumber}}", "We received {{grandTotal}} via {{paymentGateway}}."],
      ["order_dispatched", "Order dispatched", "Your order {{orderNumber}} is on the way", "Track it with {{deliveryPartner}}: {{trackingUrl}}"],
      ["order_delivered", "Order delivered", "Your order {{orderNumber}} was delivered", "Hope you enjoy it. Reply to this email if anything is wrong."],
    ].map(([key, name, subject, body]) => ({ _id: oid(), key, name, subject, body, isActive: true, updatedAt: at("2026-10-01") })),
    roles: [
      role(101, "Account Manager", "Customer and vendor accounts", { users: "rcu", vendors: "ru" }, "2026-09-01"),
      role(102, "Vendor Onboarding Executive", "Onboards vendors and tracks monthly numbers", { users: "c", vendors: "r", reports: "r" }, "2026-09-02"),
      role(103, "KYC Manager", "Reviews vendor KYC and store activation", { kyc: "ru", vendors: "ru" }, "2026-09-03"),
      role(104, "Order Manager", "Orders, delivery partners and shipments", { orders: "ru", logistics: "rcu" }, "2026-09-04"),
      role(105, "Revenue Manager", "Payments, orders and revenue reports", { payments: "r", orders: "r", reports: "r" }, "2026-09-05"),
      role(106, "Product Manager", "Products and categories", { products: "ru", categories: "rcud", vendors: "r" }, "2026-09-06"),
    ],
    users: [
      user(1, "Aarav Mehta", "super@gadgetbaba.test", "+919810000001", "super_admin", "2026-01-05"),
      user(2, "Meera Iyer", "accounts@gadgetbaba.test", "+919810000002", "sub_admin", "2026-09-10"),
      user(3, "Neha Sharma", "onboard@gadgetbaba.test", "+919810000003", "sub_admin", "2026-09-10"),
      user(4, "Imran Ali", "kyc@gadgetbaba.test", "+919810000004", "sub_admin", "2026-09-11"),
      user(5, "Pooja Nair", "orders@gadgetbaba.test", "+919810000005", "sub_admin", "2026-09-11"),
      user(6, "Rahul Desai", "revenue@gadgetbaba.test", "+919810000006", "sub_admin", "2026-09-12"),
      user(7, "Sana Qureshi", "products@gadgetbaba.test", "+919810000007", "sub_admin", "2026-09-12"),
      user(8, "Kabir Singh", "kabir@gadgetbaba.test", "+919810000008", "sub_admin", "2026-10-01"),
      user(21, "Aarav Sharma", "aarav@example.com", "+919876543210", "customer", "2026-10-02"),
      user(22, "Neel Sharma", "neel@example.com", "+919811122233", "customer", "2026-10-15"),
      user(23, "Aisha Khan", "aisha@example.com", "+919822233344", "customer", "2026-11-01"),
      user(24, "Vikram Rao", "vikram@example.com", "+919833344455", "customer", "2026-11-08"),
      user(25, "Meera Pillai", "meera.p@example.com", "+919844455566", "customer", "2026-11-19"),
      user(26, "Farhan Qureshi", "farhan@example.com", "+919855566677", "customer", "2026-12-01", false),
      user(31, "Riya Kapoor", "riya@babagadgets.example", "+919810011122", "vendor", "2026-03-14"),
      user(32, "Aman Joshi", "aman@northcircuit.example", "+919811010101", "vendor", "2026-06-02"),
      user(33, "Sana Mirza", "sana@pixelhouse.example", "+919900001122", "vendor", "2026-11-05"),
      user(34, "Dev Patel", "dev@waveretail.example", "+919810099001", "vendor", "2026-11-12"),
      user(35, "Leela Menon", "leela@metroaudio.example", "+919847002211", "vendor", "2026-11-20"),
      user(36, "Arjun Bose", "arjun@freshvolt.example", "+919830012345", "vendor", "2026-12-02"),
      user(41, "Tanvi Gupta", "tanvi@example.com", "+919866677788", "affiliate", "2026-10-20"),
      user(42, "Neha Shares", "nehashares@example.com", "+919877788899", "affiliate", "2026-11-03"),
    ],
    subAdminProfiles: [
      [2, 101, "Accounts"],
      [3, 102, "Vendor Operations"],
      [4, 103, "Compliance"],
      [5, 104, "Fulfilment"],
      [6, 105, "Finance"],
      [7, 106, "Catalog"],
      [8, 102, "Vendor Operations"],
    ].map(([userN, roleN, department]) => ({ _id: id(200 + userN), userId: id(userN), rbacRoleId: id(roleN), department, createdBy: SUPER, createdAt: at("2026-09-10") })),
    vendorProfiles: [
      vendor(301, 31, "Baba Gadgets", "Baba Gadgets Pvt Ltd", "07ABCDE1234F1Z5", "ABCDE1234F", "approved", true, 3, "2026-03-14", "GSTIN, PAN and cancelled cheque verified."),
      vendor(302, 32, "North Circuit", "North Circuit Traders", "04BBBBB2222B1Z1", "BBBBB2222B", "approved", true, 3, "2026-06-02", "Verified."),
      vendor(303, 33, "Pixel House", "Pixel House LLP", "08CCCCC3333C1Z3", "CCCCC3333C", "pending", false, 8, "2026-11-05"),
      vendor(304, 34, "Wave Retail", "Wave Retail", "24QWERT9876L1Z2", "QWERT9876L", "rejected", false, 8, "2026-11-12", "PAN name does not match the GST certificate."),
      vendor(305, 35, "Metro Audio", "Metro Audio Co", "32DDDDD4444D1Z9", "DDDDD4444D", "correction_required", false, 3, "2026-11-20", "Upload a clearer cancelled cheque."),
      vendor(306, 36, "Fresh Volt", "Fresh Volt Electronics", "", "EEEEE5555E", "not_submitted", false, 3, "2026-12-02"),
    ],
    categories: [
      category(401, "Mobiles", null, 8),
      category(402, "Laptops", null, 6),
      category(403, "Audio", null, 12),
      category(404, "Smart Watches", null, 10),
      category(405, "Accessories", null, 15),
      category(406, "Drones", null, 10, false),
      category(411, "Smartphones", 401, 8),
      category(412, "Wireless Earbuds", 403, 12),
      category(413, "Headphones", 403, 12),
      category(414, "Chargers", 405, 15),
    ],
    products: [
      product(501, "Apple iPhone 15 128GB", 301, 401, 411, 65499, 79900, 12, "active", "approved", 171),
      product(502, "Sony WH-CH520", 301, 403, 413, 3999, 4999, 40, "active", "approved", 147),
      product(503, "boAt Wave Call Plus", 302, 404, null, 1499, 6999, 80, "active", "approved", 60),
      product(504, "MacBook Air M3", 302, 402, null, 89999, 114999, 6, "draft", "pending", 1240),
      product(505, "Noise ColorFit Pro", 303, 404, null, 2499, 7999, 30, "draft", "pending", 55),
      product(506, "Anker 20W Charger", 301, 405, 414, 999, 1999, 120, "active", "approved", 50),
      product(507, "realme Buds T300", 305, 403, 412, 3249, 4499, 25, "inactive", "rejected", 45, "Product images contain watermarked competitor logos."),
    ],
    deliveryPartners: [
      { _id: id(601), name: "Delhivery Surface", code: "DELHIVERY", contactPhone: "+911246719500", trackingUrlTemplate: "https://www.delhivery.com/track/package/{{trackingNumber}}", isActive: true, createdAt: at("2026-09-01") },
      { _id: id(602), name: "Demo Courier", code: "DEMOCOURIER", contactPhone: "", trackingUrlTemplate: "https://tracking.example.com/{{trackingNumber}}", isActive: true, createdAt: at("2026-09-01") },
    ],
    masterOrders: [
      order(701, "GB-2026-10421", 21, "2026-12-10", "razorpay", "paid", "", delhi, [
        sub(801, 301, [line(501, "Apple iPhone 15 128GB", 1, 65499, 171)], "in_transit", "2026-12-10", ["received", "processing", "ready_for_dispatch", "partner_assigned", "dispatched", "in_transit"], 601, "AWB987654321"),
      ]),
      order(702, "GB-2026-10422", 22, "2026-12-12", "phonepe", "paid", "GADGET15", address("Neel Sharma", "+919811122233", "14 Hauz Khas", "New Delhi", "Delhi", "110016"), [
        sub(802, 301, [line(502, "Sony WH-CH520", 1, 3999, 147)], "processing", "2026-12-12", ["received", "processing"]),
        sub(803, 302, [line(503, "boAt Wave Call Plus", 1, 1499, 60)], "ready_for_dispatch", "2026-12-12", ["received", "processing", "ready_for_dispatch"]),
      ]),
      order(703, "GB-2026-10423", 23, "2026-12-14", "razorpay", "pending", "", address("Aisha Khan", "+919822233344", "88 Banjara Hills", "Hyderabad", "Telangana", "500034"), [
        sub(804, 301, [line(506, "Anker 20W Charger", 1, 999, 50)], "received", "2026-12-14", ["received"]),
      ]),
      order(704, "GB-2026-10398", 24, "2026-11-28", "razorpay", "paid", "", address("Vikram Rao", "+919833344455", "5 MG Road", "Bengaluru", "Karnataka", "560001"), [
        sub(805, 301, [line(502, "Sony WH-CH520", 1, 3999, 147)], "return_requested", "2026-11-28", ["received", "processing", "ready_for_dispatch", "partner_assigned", "dispatched", "in_transit", "delivered", "return_requested"], 601, "AWB555120"),
      ]),
      order(705, "GB-2026-10377", 25, "2026-11-20", "phonepe", "failed", "", address("Meera Pillai", "+919844455566", "21 Boat Club Road", "Chennai", "Tamil Nadu", "600028"), [
        sub(806, 302, [line(503, "boAt Wave Call Plus", 1, 1499, 60)], "cancelled", "2026-11-20", ["received", "cancelled"]),
      ]),
      order(706, "GB-2026-10350", 21, "2026-11-02", "razorpay", "refunded", "", delhi, [
        sub(807, 302, [line(503, "boAt Wave Call Plus", 2, 1499, 60)], "returned", "2026-11-02", ["received", "processing", "ready_for_dispatch", "partner_assigned", "dispatched", "in_transit", "delivered", "return_requested", "returned"], 601, "AWB441002"),
      ]),
    ],
    coupons: [
      { _id: id(651), code: "GADGET15", discountType: "percentage", discountValue: 15, maxDiscountAmount: 1000, minOrderAmount: 1999, usageLimit: 500, usedCount: 12, validFrom: at("2026-12-01"), validUntil: at("2026-12-31"), isActive: true, createdAt: at("2026-11-30") },
      { _id: id(652), code: "DIWALI500", discountType: "flat", discountValue: 500, maxDiscountAmount: null, minOrderAmount: 4999, usageLimit: null, usedCount: 48, validFrom: at("2026-10-15"), validUntil: at("2026-11-05"), isActive: false, createdAt: at("2026-10-10") },
    ],
    affiliateProfiles: [
      { _id: id(901), userId: id(41), referralCode: "GBTANVI", totalClicks: 128, totalConversions: 6, pendingEarnings: 2085, paidEarnings: 0, createdAt: at("2026-10-20") },
      { _id: id(902), userId: id(42), referralCode: "GBNEHA", totalClicks: 54, totalConversions: 2, pendingEarnings: 120, paidEarnings: 500, createdAt: at("2026-11-03") },
    ],
    affiliateCommissions: [
      { _id: id(951), affiliateId: id(901), masterOrderId: id(704), subOrderId: id(805), amount: 120, status: "approved", approvedAt: at("2026-12-01"), payoutReference: "", createdAt: at("2026-11-28") },
      { _id: id(952), affiliateId: id(901), masterOrderId: id(701), subOrderId: id(801), amount: 1965, status: "pending", payoutReference: "", createdAt: at("2026-12-10") },
      { _id: id(953), affiliateId: id(902), masterOrderId: id(702), subOrderId: id(802), amount: 120, status: "pending", payoutReference: "", createdAt: at("2026-12-12") },
      { _id: id(954), affiliateId: id(902), masterOrderId: id(706), subOrderId: id(807), amount: 500, status: "paid", payoutReference: "NEFT-UTR-1001", createdAt: at("2026-11-02") },
    ],
    // Returns are proposed in the customer API doc (GET/PATCH /admin/returns); not in v1.1.0 yet.
    categoryRequests: [
      { _id: id(1101), vendorId: id(301), name: "Gaming Controllers", parentId: id(405), reason: "We stock wireless gamepads for phones and PCs and need a place to list them.", status: "pending", remarks: "", createdAt: at("2026-12-20") },
      { _id: id(1102), vendorId: id(302), name: "Projectors", parentId: null, reason: "Mini projectors for home use, about 20 models from three brands.", status: "pending", remarks: "", createdAt: at("2026-12-18") },
      { _id: id(1103), vendorId: id(301), name: "Vape Pens", parentId: id(405), reason: "Customers keep asking for electronic vape pens.", status: "rejected", remarks: "GadgetBaba does not sell vaping products.", reviewedAt: at("2026-12-10"), createdAt: at("2026-12-08") },
    ],
    returns: [
      {
        _id: id(1001), returnNumber: "RT-2026-0012", masterOrderId: id(704), subOrderId: id(805), customerId: id(24), vendorId: id(301),
        items: [{ productId: id(502), title: "Sony WH-CH520", quantity: 1, unitPrice: 3999 }],
        reason: "defective", comments: "Left ear cup has no sound.", status: "requested", refundAmount: 3999, remarks: "",
        history: [{ status: "requested", note: "Left ear cup has no sound.", timestamp: at("2026-12-18") }],
        createdAt: at("2026-12-18"),
      },
      {
        _id: id(1002), returnNumber: "RT-2026-0007", masterOrderId: id(706), subOrderId: id(807), customerId: id(21), vendorId: id(302),
        items: [{ productId: id(503), title: "boAt Wave Call Plus", quantity: 2, unitPrice: 1499 }],
        reason: "not_as_described", comments: "Strap colour is different from the photos.", status: "refunded", refundAmount: 2998, remarks: "Refund sent to the original card.",
        history: ["requested", "approved", "picked_up", "received", "refunded"].map((status, index) => ({ status, note: "", timestamp: new Date(new Date("2026-11-10T10:00:00.000Z").getTime() + index * 86400000).toISOString() })),
        createdAt: at("2026-11-10"),
      },
    ],
    notificationLog: [],
  };
}

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.users && saved?.roles && saved?.masterOrders && saved?.returns) return saved;
  } catch {
    /* fall through to seed */
  }
  return seed();
}

export function save(db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function resetMock() {
  localStorage.removeItem(KEY);
}
