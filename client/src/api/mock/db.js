import { photos } from "../../data/photos";

// Demo data for the in-browser mock of the customer API (customer-api.json v1.0.0).
// Field names follow the spec and admin v1.2.0: Product.title / sellingPrice / mrp,
// MasterOrder.orderNumber / grandTotal, sub-order items[].title / unitPrice / totalPrice,
// statusHistory[].timestamp.
const KEY = "gadgetbaba-customer-mock-v1";

export const id = (n) => `65f1a2b3c4d5${String(n).padStart(12, "0")}`;
const DAY = 24 * 3600 * 1000;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 3600 * 1000).toISOString();

export function oid() {
  const random = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return (Date.now().toString(16) + random).slice(0, 24);
}

// [n, slug, name, commission%, image, [[n, slug, name], ...]]
const CATEGORIES = [
  [401, "mobiles", "Mobiles", 8, photos.iphoneDark, [[421, "iphone", "iPhone"], [422, "android-phones", "Android phones"]]],
  [402, "laptops", "Laptops", 6, photos.laptop, [[423, "macbooks", "MacBooks"], [424, "windows-laptops", "Windows laptops"]]],
  [403, "tablets", "Tablets", 7, photos.tablet, [[425, "ipad", "iPad"], [426, "android-tablets", "Android tablets"]]],
  [404, "audio", "Audio", 12, photos.headphones, [[427, "headphones", "Headphones"], [428, "earbuds", "Wireless earbuds"]]],
  [405, "smart-watches", "Smart Watches", 10, photos.watch, [[429, "calling-watches", "Calling watches"], [430, "fitness", "Fitness watches"]]],
  [406, "tv", "TV & Appliances", 6, photos.tv, [[431, "4k-tv", "4K TVs"], [432, "led-tv", "LED TVs"]]],
  [407, "cameras", "Cameras", 8, photos.camera, [[433, "mirrorless", "Mirrorless"], [434, "action", "Action cameras"]]],
  [408, "gaming", "Gaming", 10, photos.gamepad, [[435, "controllers", "Controllers"]]],
  [409, "accessories", "Accessories", 15, photos.cables, [[436, "cables", "Cables"], [437, "chargers", "Chargers"]]],
  [410, "home-lifestyle", "Home & Lifestyle", 12, photos.lifestyle, [[438, "wellness", "Wellness"], [439, "lighting", "Lighting"]]],
  [411, "smart-home", "Smart Home", 12, photos.smartHome, [[440, "smart-plugs", "Smart plugs"], [441, "smart-lighting", "Smart lighting"]]],
];

// [n, slug, title, brand, categoryN, subN, vendorN, sellingPrice, mrp, stock, rating, ratingCount, images, weightGrams, daysOld]
const PRODUCTS = [
  [501, "iphone-15", "Apple iPhone 15 (128GB) - Black", "Apple", 401, 421, 301, 57999, 79900, 14, 4.6, 12845, [photos.iphoneDark, photos.iphoneSilver, photos.iphoneBlue, photos.iphonePurple], 171, 60],
  [502, "galaxy-s24", "Samsung Galaxy S24 (256GB)", "Samsung", 401, 422, 302, 50999, 74999, 22, 4.5, 9012, [photos.samsung], 167, 40],
  [503, "pixel-8", "Google Pixel 8", "Google", 401, 422, 302, 52999, 76999, 3, 4.4, 2104, [photos.pixel], 187, 90],
  [504, "oneplus-12", "OnePlus 12", "OnePlus", 401, 422, 302, 54999, 69999, 18, 4.5, 3420, [photos.iphoneBlue], 220, 20],
  [505, "macbook-air-m3", "MacBook Air M3 13-inch", "Apple", 402, 423, 301, 89999, 114999, 6, 4.7, 1820, [photos.laptop], 1240, 30],
  [506, "yoga-slim", "Lenovo Yoga Slim 7", "Lenovo", 402, 424, 302, 62999, 84999, 9, 4.3, 904, [photos.laptop], 1390, 70],
  [507, "ipad-10", "Apple iPad (10th Gen)", "Apple", 403, 425, 301, 34999, 44900, 12, 4.6, 2200, [photos.tablet], 477, 120],
  [508, "tab-s9", "Samsung Galaxy Tab S9", "Samsung", 403, 426, 302, 52999, 69999, 7, 4.4, 811, [photos.tablet], 498, 45],
  [509, "sony-wh", "Sony WH-CH520 Wireless Headphones", "Sony", 404, 427, 303, 2999, 4999, 40, 4.4, 4021, [photos.headphones], 147, 150],
  [510, "realme-buds", "realme Buds T300", "realme", 404, 428, 303, 3249, 4499, 25, 4.0, 8022, [photos.buds], 45, 35],
  [511, "airpods-pro", "Apple AirPods Pro (2nd Gen)", "Apple", 404, 428, 301, 22999, 26900, 11, 4.6, 5100, [photos.buds], 51, 100],
  [512, "airdopes-141", "boAt Airdopes 141", "boAt", 404, 428, 303, 1399, 2999, 60, 4.2, 12011, [photos.airdopes], 40, 200],
  [513, "boat-wave", "boAt Wave Call Plus Smartwatch", "boAt", 405, 429, 303, 4499, 6999, 80, 4.3, 6020, [photos.watch], 45, 80],
  [514, "noise-colorfit", "Noise ColorFit Pro", "Noise", 405, 430, 303, 3999, 7999, 30, 4.1, 1530, [photos.watchGold], 55, 60],
  [515, "bravia-43", "Sony Bravia 43 inch 4K Google TV", "Sony", 406, 431, 302, 42999, 59999, 4, 4.5, 604, [photos.tv], 9800, 25],
  [516, "crystal-43", "Samsung Crystal 43 inch 4K", "Samsung", 406, 432, 302, 31999, 44999, 8, 4.3, 410, [photos.tv], 8600, 50],
  [517, "alpha-zv", "Sony Alpha ZV-E10 Mirrorless Camera", "Sony", 407, 433, 301, 74999, 99999, 5, 4.6, 312, [photos.camera], 343, 15],
  [518, "gopro-hero", "GoPro HERO Action Camera", "GoPro", 407, 434, 301, 24999, 32999, 0, 4.2, 208, [photos.camera], 154, 110],
  [519, "dualsense", "Sony DualSense Wireless Controller", "Sony", 408, 435, 303, 4999, 5990, 16, 4.7, 2530, [photos.gamepad], 280, 40],
  [520, "xbox-pad", "Xbox Wireless Controller", "Microsoft", 408, 435, 303, 5490, 6990, 2, 4.4, 902, [photos.gamepad], 287, 55],
  [521, "usb-c-cable", "Apple USB-C Charge Cable (1 m)", "Apple", 409, 436, 301, 1499, 2499, 120, 4.3, 1510, [photos.cables], 30, 170],
  [522, "anker-charger", "Anker 20W USB-C Charger", "Anker", 409, 437, 302, 999, 1999, 90, 4.5, 3204, [photos.cables], 50, 140],
  [523, "diffuser", "Philips Aroma Diffuser", "Philips", 410, 438, 303, 1299, 2499, 35, 4.1, 702, [photos.lifestyle], 600, 65],
  [524, "desk-lamp", "Wipro LED Desk Lamp", "Wipro", 410, 439, 303, 899, 1999, 0, 4.0, 410, [photos.lifestyle], 800, 75],
  [525, "smart-plug", "Wipro 16A Smart Plug", "Wipro", 411, 440, 302, 799, 1499, 70, 4.4, 2108, [photos.smartHome], 120, 10],
  [526, "smart-bulb", "Syska 9W Smart Bulb", "Syska", 411, 441, 302, 499, 999, 150, 4.2, 903, [photos.smartHome], 90, 5],
];

const SPECS = {
  501: [["Display", "6.1-inch Super Retina XDR, Dynamic Island"], ["Chip", "A16 Bionic"], ["Camera", "48MP Main, 12MP Ultra Wide"], ["Front camera", "12MP TrueDepth"], ["Battery", "All-day battery, USB-C charging"], ["OS", "iOS 17"], ["Connectivity", "5G, Wi-Fi 6, Bluetooth 5.3"], ["SIM", "Dual eSIM"], ["Warranty", "1 year manufacturer warranty"]],
  509: [["Type", "Wireless on-ear"], ["Battery", "Up to 50 hours"], ["Charging", "USB-C, 3 min for 1.5 hours of play"], ["Bluetooth", "5.2"], ["Warranty", "1 year"]],
};
const DESCRIPTIONS = {
  501: "iPhone 15 has Dynamic Island, a 48MP Main camera and USB-C, in a durable colour-infused glass and aluminium design. In the box: iPhone, USB-C charge cable and documentation.",
  509: "Light on-ear headphones with up to 50 hours of battery life, quick charging and a clear voice pickup for calls. Connect with the Sony Headphones app to tune the sound.",
};

function seed() {
  const categories = [];
  for (const [n, slug, name, commissionPercent, image, children] of CATEGORIES) {
    categories.push({ _id: id(n), name, slug, parentId: null, image, commissionPercent, isActive: true });
    for (const [childN, childSlug, childName] of children) categories.push({ _id: id(childN), name: childName, slug: childSlug, parentId: id(n), image: "", commissionPercent, isActive: true });
  }

  const products = PRODUCTS.map(([n, slug, title, brand, categoryN, subN, vendorN, sellingPrice, mrp, stock, rating, ratingCount, images, weightGrams, daysOld]) => ({
    _id: id(n), slug, title, brand, categoryId: id(categoryN), subCategoryId: id(subN), vendorId: id(vendorN), sellingPrice, mrp, stock, rating, ratingCount, images, weightGrams,
    description: DESCRIPTIONS[n] || `${title} from ${brand}, sold by a verified GadgetBaba seller. Genuine product with the full manufacturer warranty and a GST invoice.`,
    specifications: (SPECS[n] || [["Brand", brand], ["Warranty", "1 year manufacturer warranty"], ["In the box", "Product, documentation"]]).map(([key, value]) => ({ key, value })),
    status: "active", approvalStatus: "approved", isDeleted: false, createdAt: ago(daysOld),
  }));

  const address = (n, userN, label, fullName, phone, line1, landmark, city, state, pincode, isDefault) => ({
    _id: id(n), userId: id(userN), label, fullName, phone, line1, line2: "", landmark, city, state, pincode, country: "India", isDefault, createdAt: ago(100),
  });
  const ship = (a) => ({ fullName: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2, landmark: a.landmark, city: a.city, state: a.state, pincode: a.pincode, country: a.country });
  const home = address(601, 21, "home", "Aarav Sharma", "+919876543210", "42 Green Park", "Near metro gate 2", "New Delhi", "Delhi", "110016", true);
  const work = address(602, 21, "work", "Aarav Sharma", "+919876543210", "Tower B, Cyber City", "", "Gurugram", "Haryana", "122002", false);

  const line = (productN, quantity) => {
    const product = products.find((item) => item._id === id(productN));
    return { productId: product._id, title: product.title, image: product.images[0], quantity, unitPrice: product.sellingPrice, mrp: product.mrp, totalPrice: product.sellingPrice * quantity };
  };
  const steps = (list, startDays) => list.map(([status, hoursIn, note = ""]) => ({ status, note, timestamp: new Date(Date.now() - startDays * DAY + hoursIn * 3600 * 1000).toISOString() }));
  const sub = (n, vendorN, items, orderStatus, history, extra = {}) => ({
    _id: id(n), vendorId: id(vendorN), items, subTotal: items.reduce((sum, item) => sum + item.totalPrice, 0), orderStatus, statusHistory: history,
    deliveryPartner: "", trackingNumber: "", trackingUrl: "", deliveredAt: null, cancellationReason: "", ...extra,
  });
  const order = (n, number, userN, days, subOrders, a, gateway, extra = {}) => {
    const itemsTotal = subOrders.reduce((sum, entry) => sum + entry.subTotal, 0);
    const mrpTotal = subOrders.reduce((sum, entry) => sum + entry.items.reduce((total, item) => total + item.mrp * item.quantity, 0), 0);
    const couponDiscount = extra.couponDiscount || 0;
    return {
      _id: id(n), orderNumber: number, customerId: id(userN), createdAt: ago(days), shippingAddress: ship(a), subOrders, itemsTotal, mrpTotal, couponCode: "", couponDiscount,
      shipping: 0, grandTotal: itemsTotal - couponDiscount, paymentStatus: "paid", payment: { gateway, status: "paid", paidAt: ago(days) }, referral: null, holdExpiresAt: null, ...extra,
    };
  };
  const delhivery = (awb) => ({ deliveryPartner: "Delhivery Surface", trackingNumber: awb, trackingUrl: `https://www.delhivery.com/track/package/${awb}` });
  const shipped = [["received", 0], ["processing", 3], ["ready_for_dispatch", 6], ["partner_assigned", 7], ["dispatched", 20]];

  const masterOrders = [
    order(701, "GB-2026-10470", 21, 0.1, [sub(801, 303, [line(513, 1)], "received", steps([["received", 0]], 0.1))], home, "razorpay"),
    order(702, "GB-2026-10421", 21, 2, [sub(802, 302, [line(502, 1)], "in_transit", steps([...shipped, ["in_transit", 30, "Reached Delhi hub"]], 2), delhivery("DL82911044"))], home, "razorpay"),
    order(703, "GB-2026-10302", 21, 8, [
      sub(803, 303, [line(509, 1)], "delivered", steps([...shipped, ["in_transit", 40], ["delivered", 120]], 8), { ...delhivery("DL11092331"), deliveredAt: ago(3) }),
      sub(804, 302, [line(522, 2)], "delivered", steps([...shipped, ["in_transit", 40], ["delivered", 120]], 8), { ...delhivery("DL11092332"), deliveredAt: ago(3) }),
    ], home, "phonepe", { couponCode: "BABA500", couponDiscount: 500 }),
    order(704, "GB-2026-10188", 21, 45, [sub(805, 303, [line(512, 1)], "returned", steps([...shipped, ["delivered", 120], ["return_requested", 170], ["returned", 260]], 45), { ...delhivery("DL70112008"), deliveredAt: ago(40) })], work, "razorpay"),
    order(705, "GB-2026-10290", 21, 20, [sub(806, 301, [line(521, 1)], "cancelled", steps([["received", 0], ["cancelled", 5, "Ordered by mistake"]], 20), { cancellationReason: "Ordered by mistake" })], home, "razorpay", { paymentStatus: "refunded", payment: { gateway: "razorpay", status: "refunded", paidAt: ago(20) } }),
    // Referred by Tanvi (affiliate GBTANVI), bought by another customer.
    order(706, "GB-2026-09961", 23, 30, [sub(807, 301, [line(501, 1)], "delivered", steps([...shipped, ["delivered", 90]], 30), { ...delhivery("DL60001001"), deliveredAt: ago(26) })], address(603, 23, "home", "Kabir Rao", "+919811100022", "8 Park Street", "", "Kolkata", "West Bengal", "700016", true), "razorpay", { referral: "GBTANVI" }),
    order(707, "GB-2026-10433", 23, 4, [sub(808, 303, [line(509, 1)], "dispatched", steps(shipped, 4), delhivery("DL60001002"))], address(604, 23, "home", "Kabir Rao", "+919811100022", "8 Park Street", "", "Kolkata", "West Bengal", "700016", true), "phonepe", { referral: "GBTANVI" }),
  ];

  return {
    users: [
      { _id: id(21), name: "Aarav Sharma", email: "aarav@example.com", phone: "+919876543210", roleType: "customer", isActive: true, phoneVerified: true, emailVerified: true, hasPassword: true, createdAt: ago(300) },
      { _id: id(22), name: "Tanvi Gupta", email: "tanvi@example.com", phone: "+919812345678", roleType: "customer", isActive: true, phoneVerified: true, emailVerified: false, hasPassword: true, createdAt: ago(200) },
      { _id: id(23), name: "Kabir Rao", email: "kabir@example.com", phone: "+919811100022", roleType: "customer", isActive: true, phoneVerified: true, emailVerified: true, hasPassword: false, createdAt: ago(60) },
      { _id: id(24), name: "Riya Kapoor", email: "seller@gadgetbaba.test", phone: "+919810011122", roleType: "vendor", isActive: true, phoneVerified: true, emailVerified: true, hasPassword: true, createdAt: ago(250) },
    ],
    vendors: [
      { _id: id(301), storeName: "Baba Gadgets", isStoreActive: true, kycStatus: "approved" },
      { _id: id(302), storeName: "North Circuit", isStoreActive: true, kycStatus: "approved" },
      { _id: id(303), storeName: "Metro Audio", isStoreActive: true, kycStatus: "approved" },
    ],
    categories,
    products,
    addresses: [home, work],
    coupons: [
      { code: "GADGET10", type: "percent", value: 10, maxDiscount: 2000, minOrder: 0, isActive: true, startsAt: ago(30), endsAt: new Date(Date.now() + 60 * DAY).toISOString(), usageLimit: 1000, used: 12 },
      { code: "BABA500", type: "flat", value: 500, minOrder: 1999, isActive: true, startsAt: ago(30), endsAt: new Date(Date.now() + 60 * DAY).toISOString(), usageLimit: 500, used: 40 },
      { code: "WELCOME", type: "flat", value: 1000, minOrder: 9999, isActive: true, startsAt: ago(30), endsAt: new Date(Date.now() + 60 * DAY).toISOString(), usageLimit: 1000, used: 3 },
      { code: "DIWALI25", type: "percent", value: 25, maxDiscount: 5000, minOrder: 0, isActive: true, startsAt: ago(70), endsAt: ago(50), usageLimit: 1000, used: 800 },
    ],
    config: {
      flatShippingRate: 49, freeShippingThreshold: 499, enabledGateways: ["razorpay", "phonepe"], razorpayKeyId: "rzp_test_demo", returnWindowDays: 7,
      supportEmail: "support@gadgetbaba.com", supportPhone: "+911140001234", maxOrderQtyPerItem: 5, affiliateCommissionPercent: 5, attributionWindowDays: 30,
    },
    carts: {
      [id(21)]: { items: [{ _id: id(901), productId: id(501), quantity: 1, priceAtAdd: 57999 }, { _id: id(902), productId: id(509), quantity: 1, priceAtAdd: 2999 }], couponCode: "" },
    },
    wishlists: { [id(21)]: [id(511), id(519)] },
    masterOrders,
    returns: [
      {
        _id: id(1001), returnNumber: "RT-2026-0003", masterOrderId: id(704), subOrderId: id(805), customerId: id(21),
        items: [{ productId: id(512), title: "boAt Airdopes 141", quantity: 1, unitPrice: 1399 }], reason: "not_working", comment: "Right earbud does not charge.", images: [],
        status: "refunded", refundAmount: 1399, remarks: "Refunded to the original payment method.", createdAt: ago(38),
        history: [{ status: "requested", timestamp: ago(38) }, { status: "approved", timestamp: ago(37) }, { status: "picked_up", timestamp: ago(35) }, { status: "received", timestamp: ago(33) }, { status: "refunded", timestamp: ago(32) }],
      },
    ],
    reviews: [
      { _id: id(1101), productId: id(501), userId: id(23), name: "Rohan Mehta", rating: 5, title: "Worth the upgrade", comment: "Camera quality is next level and the battery lasts a full day.", verifiedPurchase: true, createdAt: ago(25) },
      { _id: id(1102), productId: id(501), userId: id(22), name: "Priya Sharma", rating: 4, title: "Great phone, no charger in box", comment: "Smooth and fast. You need to buy the adapter separately.", verifiedPurchase: true, createdAt: ago(40) },
      { _id: id(1103), productId: id(509), userId: id(23), name: "Kabir Rao", rating: 4, title: "Light and loud enough", comment: "Comfortable for long calls. Bass is decent for the price.", verifiedPurchase: true, createdAt: ago(10) },
    ],
    affiliateProfiles: [
      { _id: id(1201), userId: id(22), referralCode: "GBTANVI", commissionPercent: 5, status: "active", payoutDetails: null, joinedAt: ago(90) },
    ],
    affiliateClicks: Array.from({ length: 23 }, (_, index) => ({ ref: "GBTANVI", visitorId: `seed-${index}`, productId: index % 3 ? id(501) : null, landingPath: index % 3 ? "/product/" + id(501) : "/", day: ago(index % 20).slice(0, 10), createdAt: ago(index % 20) })),
    affiliateCommissions: [
      { _id: id(1301), affiliateId: id(1201), masterOrderId: id(706), orderNumber: "GB-2026-09961", subOrderId: id(807), items: ["Apple iPhone 15 (128GB) - Black"], orderAmount: 57999, amount: 2900, status: "paid", createdAt: ago(30) },
      { _id: id(1302), affiliateId: id(1201), masterOrderId: id(707), orderNumber: "GB-2026-10433", subOrderId: id(808), items: ["Sony WH-CH520 Wireless Headphones"], orderAmount: 2999, amount: 150, status: "pending", createdAt: ago(4) },
    ],
    affiliatePayouts: [{ _id: id(1401), affiliateId: id(1201), amount: 2900, payoutReference: "UTR2026111900123", paidAt: ago(15), commissionCount: 1 }],
    otpSent: {},
  };
}

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.users && saved?.masterOrders) return saved;
  } catch {
    /* fall through to seed */
  }
  return seed();
}

export function save(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error("Browser storage is full. Reset the demo data.");
  }
}

export function resetMock() {
  localStorage.removeItem(KEY);
}
