import { load, oid, save } from "./db";

// In-browser stand-in for the customer API (customer-api.json v1.0.0): same envelope,
// validation and error codes (OUT_OF_STOCK, PRICE_CHANGED, COUPON_INVALID, OTP_INVALID,
// OTP_RATE_LIMITED, PAYMENT_FAILED, ACCOUNT_BLOCKED), so the website can be built and
// tested before the backend is reachable. Any password works for an account that has
// one; any 6-digit code works except 000000, which answers OTP_INVALID.

const ACCESS_TTL_MS = 15 * 60 * 1000;
const HOLD_MS = 15 * 60 * 1000;
const DAY = 24 * 3600 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{9,14}$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const OTP_PURPOSES = ["register", "login", "reset_password", "password_reset", "change_phone", "verify_phone", "verify_email"];
const RETURN_REASONS = ["damaged", "wrong_item", "not_as_described", "not_working", "other"];
const CANCELLABLE = ["received", "processing", "ready_for_dispatch"];
const SORTS = ["relevance", "price_asc", "price_desc", "newest", "discount", "rating"];
const strongPassword = (value) => typeof value === "string" && value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
const PASSWORD_MESSAGE = "password needs at least 8 characters with an uppercase letter, a lowercase letter and a digit";

class Fail extends Error {
  constructor(statusCode, message, errors, code, data) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.data = data;
  }
}

const isId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
const str = (value, min, max = Infinity) => typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
const given = (value) => value !== undefined;
const now = () => new Date().toISOString();
const byId = (list, key) => list.find((item) => item._id === key) || null;
const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
const otpOk = (value) => /^\d{6}$/.test(String(value || ""));
const digits10 = (value) => String(value || "").replace(/\D/g, "").slice(-10);
const discountOf = (product) => (product.mrp > product.sellingPrice ? Math.round((1 - product.sellingPrice / product.mrp) * 100) : 0);

function check(rules) {
  const errors = rules.filter(([bad]) => bad).map(([, field, message]) => ({ field, message }));
  if (errors.length) throw new Fail(400, "Validation failed", errors);
}

function paginate(rows, query, fallback = 20) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || fallback));
  const total = rows.length;
  return { data: rows.slice((page - 1) * limit, page * limit), meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

const findUser = (db, identifier) => {
  const value = String(identifier || "").trim().toLowerCase();
  if (value.includes("@")) return db.users.find((item) => item.email === value) || null;
  const phone = digits10(value);
  return phone.length === 10 ? db.users.find((item) => digits10(item.phone) === phone) || null : null;
};
const affiliateOf = (db, user) => db.affiliateProfiles.find((item) => item.userId === user._id) || null;

function sessionUser(db, user) {
  const affiliate = affiliateOf(db, user);
  return {
    _id: user._id, id: user._id, name: user.name, email: user.email, phone: user.phone, roleType: user.roleType, isActive: user.isActive,
    phoneVerified: user.phoneVerified, emailVerified: user.emailVerified, hasPassword: Boolean(user.hasPassword),
    affiliate: affiliate ? { _id: affiliate._id, referralCode: affiliate.referralCode } : null,
  };
}

function signIn(db, user, message, extra = {}) {
  if (!user.isActive) throw new Fail(403, "This account is blocked. Contact support.", undefined, "ACCOUNT_BLOCKED");
  const accessToken = `mockaccess.${user._id}.${Date.now() + ACCESS_TTL_MS}`;
  const refreshToken = `mockrefresh.${user._id}.${oid()}`;
  return ok(message, { accessToken, refreshToken, user: sessionUser(db, user), ...extra });
}

function authenticate(db, header, required = true) {
  const token = /^Bearer (.+)$/.exec(header || "")?.[1];
  if (!token) {
    if (!required) return null;
    throw new Fail(401, "Authentication required");
  }
  const [kind, userId, expires] = token.split(".");
  if (kind !== "mockaccess" || !isId(userId)) throw new Fail(401, "Invalid access token");
  if (Date.now() > Number(expires)) throw new Fail(401, "Access token expired");
  const user = byId(db.users, userId);
  if (!user) throw new Fail(401, "User not found");
  if (!user.isActive) throw new Fail(403, "This account is blocked. Contact support.", undefined, "ACCOUNT_BLOCKED");
  return user;
}

const ok = (message, data, { statusCode = 200, meta } = {}) => ({ statusCode, message, data, meta });
const routes = [];
function route(method, path, options, handler) {
  const keys = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, key) => (keys.push(key), "([^/]+)"))}$`);
  routes.push({ method, pattern, keys, handler, ...options });
}

// ---- catalog views ---------------------------------------------------------

const vendorOf = (db, product) => byId(db.vendors, product.vendorId);
const isLive = (db, product) => product && !product.isDeleted && product.status === "active" && product.approvalStatus === "approved" && vendorOf(db, product)?.isStoreActive;
const maxPerOrder = (db, product) => Math.max(0, Math.min(product.stock, db.config.maxOrderQtyPerItem));
const findProduct = (db, key) => byId(db.products, key) || db.products.find((item) => item.slug === key) || null;
function liveProduct(db, key) {
  const product = findProduct(db, key);
  if (!isLive(db, product)) throw new Fail(404, "This product is not available");
  return product;
}

const categoryRef = (db, key) => {
  const item = byId(db.categories, key);
  return item ? { _id: item._id, name: item.name, slug: item.slug } : null;
};

function card(db, product) {
  return {
    _id: product._id, slug: product.slug, title: product.title, brand: product.brand, image: product.images[0] || "", sellingPrice: product.sellingPrice, mrp: product.mrp,
    discountPercent: discountOf(product), inStock: product.stock > 0, maxPerOrder: maxPerOrder(db, product), rating: product.rating, ratingCount: product.ratingCount,
    categoryId: product.categoryId, subCategoryId: product.subCategoryId, seller: { vendorId: product.vendorId, storeName: vendorOf(db, product)?.storeName || "" },
  };
}

function detail(db, product) {
  return {
    ...card(db, product), description: product.description, images: product.images, specifications: product.specifications, weightGrams: product.weightGrams,
    categoryPath: [categoryRef(db, product.categoryId), categoryRef(db, product.subCategoryId)].filter(Boolean), createdAt: product.createdAt,
  };
}

// ---- cart ------------------------------------------------------------------

const cartOf = (db, user) => {
  db.carts[user._id] = db.carts[user._id] || { items: [], couponCode: "" };
  return db.carts[user._id];
};

function couponCheck(db, code, itemsTotal) {
  const coupon = db.coupons.find((item) => item.code === String(code || "").trim().toUpperCase());
  const at = Date.now();
  if (!coupon) return { ok: false, reason: "This coupon code does not exist" };
  if (!coupon.isActive) return { ok: false, reason: "This coupon is no longer active" };
  if (coupon.startsAt && at < new Date(coupon.startsAt).getTime()) return { ok: false, reason: "This coupon has not started yet" };
  if (coupon.endsAt && at > new Date(coupon.endsAt).getTime()) return { ok: false, reason: "This coupon has expired" };
  if (coupon.usageLimit && coupon.used >= coupon.usageLimit) return { ok: false, reason: "This coupon has reached its usage limit" };
  if (itemsTotal < (coupon.minOrder || 0)) return { ok: false, reason: `Add items worth ₹${(coupon.minOrder - itemsTotal).toLocaleString("en-IN")} more to use ${coupon.code}` };
  const raw = coupon.type === "percent" ? Math.round((itemsTotal * coupon.value) / 100) : coupon.value;
  return { ok: true, coupon, discount: Math.min(raw, coupon.maxDiscount || Infinity, itemsTotal) };
}

function shippingFor(db, payable, count) {
  if (!count) return 0;
  return payable >= db.config.freeShippingThreshold ? 0 : db.config.flatShippingRate;
}

function cartView(db, user) {
  const cart = cartOf(db, user);
  cart.items = cart.items.filter((item) => isLive(db, byId(db.products, item.productId)));
  const items = cart.items.map((item) => {
    const product = byId(db.products, item.productId);
    const max = maxPerOrder(db, product);
    const issue = product.stock <= 0 || item.quantity > product.stock ? "out_of_stock" : item.priceAtAdd !== product.sellingPrice ? "price_changed" : null;
    return {
      _id: item._id, productId: product._id, title: product.title, image: product.images[0] || "", brand: product.brand, seller: { storeName: vendorOf(db, product)?.storeName || "" },
      sellingPrice: product.sellingPrice, mrp: product.mrp, discountPercent: discountOf(product), quantity: item.quantity, maxPerOrder: max, inStock: product.stock > 0,
      stockLeft: product.stock <= 5 ? product.stock : null, lineTotal: product.sellingPrice * item.quantity, issue, ...(issue === "price_changed" ? { previousPrice: item.priceAtAdd } : {}),
    };
  });
  const itemsTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const mrpTotal = items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  let couponDiscount = 0;
  let couponIssue = "";
  if (cart.couponCode) {
    const result = couponCheck(db, cart.couponCode, itemsTotal);
    if (result.ok) couponDiscount = result.discount;
    else couponIssue = result.reason;
  }
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = shippingFor(db, itemsTotal - couponDiscount, count);
  return {
    items, itemCount: count, couponCode: cart.couponCode, couponIssue,
    totals: { itemsTotal, mrpTotal, savings: mrpTotal - itemsTotal, couponDiscount, shipping, grandTotal: itemsTotal - couponDiscount + shipping },
  };
}

function putInCart(db, user, productId, quantity, mode) {
  check([[!isId(productId), "productId", "productId must be a valid id"], [!(Number.isInteger(quantity) && quantity >= (mode === "set" ? 0 : 1)), "quantity", `quantity must be a whole number, ${mode === "set" ? 0 : 1} or more`]]);
  const product = liveProduct(db, productId);
  const cart = cartOf(db, user);
  const line = cart.items.find((item) => item.productId === product._id);
  const next = mode === "set" ? quantity : (line?.quantity || 0) + quantity;
  if (next === 0) {
    cart.items = cart.items.filter((item) => item.productId !== product._id);
    return;
  }
  if (product.stock <= 0) throw new Fail(409, `${product.title} is out of stock`, undefined, "OUT_OF_STOCK");
  if (next > product.stock) throw new Fail(409, `Only ${product.stock} left of ${product.title}`, undefined, "OUT_OF_STOCK");
  if (next > db.config.maxOrderQtyPerItem) throw new Fail(400, `You can buy at most ${db.config.maxOrderQtyPerItem} of one item`);
  if (line) {
    line.quantity = next;
    line.priceAtAdd = product.sellingPrice;
  } else cart.items.push({ _id: oid(), productId: product._id, quantity: next, priceAtAdd: product.sellingPrice });
}

// ---- orders ----------------------------------------------------------------

const TERMINAL = ["delivered", "cancelled", "return_requested", "returned"];

// Unpaid orders give their held stock back when the 15-minute hold ends.
function releaseHolds(db) {
  let changed = false;
  for (const order of db.masterOrders) {
    if (["pending", "failed"].includes(order.paymentStatus) && order.holdExpiresAt && Date.now() > new Date(order.holdExpiresAt).getTime()) {
      for (const sub of order.subOrders) {
        for (const item of sub.items) {
          const product = byId(db.products, item.productId);
          if (product) product.stock += item.quantity;
        }
        sub.orderStatus = "cancelled";
        sub.cancellationReason = "Payment was not completed";
        sub.statusHistory.push({ status: "cancelled", note: "Payment was not completed in 15 minutes", timestamp: now() });
      }
      order.paymentStatus = "expired";
      order.payment.status = "expired";
      changed = true;
    }
  }
  return changed;
}

function overallStatus(order) {
  if (["pending", "failed"].includes(order.paymentStatus)) return "payment_pending";
  if (order.paymentStatus === "expired") return "payment_expired";
  const statuses = order.subOrders.map((sub) => sub.orderStatus);
  if (statuses.every((status) => status === "cancelled")) return "cancelled";
  if (statuses.some((status) => ["return_requested", "returned"].includes(status)) && statuses.every((status) => ["returned", "cancelled", "return_requested", "delivered"].includes(status))) {
    return statuses.some((status) => status === "return_requested") ? "return_requested" : "returned";
  }
  if (statuses.every((status) => ["delivered", "cancelled"].includes(status))) return "delivered";
  return "active";
}

const myOrder = (db, user, orderId) => {
  const order = db.masterOrders.find((item) => item._id === orderId && item.customerId === user._id);
  if (!order) throw new Fail(404, "Order not found");
  return order;
};

function windowEnd(db, sub) {
  return sub.deliveredAt ? new Date(new Date(sub.deliveredAt).getTime() + db.config.returnWindowDays * DAY) : null;
}

function subView(db, order, sub) {
  const ends = windowEnd(db, sub);
  const openReturn = db.returns.some((row) => row.subOrderId === sub._id && !["rejected", "refunded"].includes(row.status));
  return {
    _id: sub._id, seller: { vendorId: sub.vendorId, storeName: byId(db.vendors, sub.vendorId)?.storeName || "" }, items: sub.items, subTotal: sub.subTotal, orderStatus: sub.orderStatus,
    deliveryPartner: sub.deliveryPartner, trackingNumber: sub.trackingNumber, trackingUrl: sub.trackingUrl, statusHistory: sub.statusHistory, deliveredAt: sub.deliveredAt,
    cancellationReason: sub.cancellationReason, canCancel: order.paymentStatus === "paid" && CANCELLABLE.includes(sub.orderStatus),
    canReturn: sub.orderStatus === "delivered" && Boolean(ends) && Date.now() < ends.getTime() && !openReturn, returnWindowEndsAt: ends ? ends.toISOString() : null,
  };
}

function orderView(db, order) {
  const hold = order.holdExpiresAt && Date.now() < new Date(order.holdExpiresAt).getTime();
  return {
    _id: order._id, orderNumber: order.orderNumber, createdAt: order.createdAt, status: overallStatus(order), paymentStatus: order.paymentStatus, payment: order.payment,
    shippingAddress: order.shippingAddress, couponCode: order.couponCode, couponDiscount: order.couponDiscount, itemsTotal: order.itemsTotal, mrpTotal: order.mrpTotal,
    shipping: order.shipping, grandTotal: order.grandTotal, holdExpiresAt: order.holdExpiresAt, canRetryPayment: ["pending", "failed"].includes(order.paymentStatus) && Boolean(hold),
    subOrders: order.subOrders.map((sub) => subView(db, order, sub)),
    returns: db.returns.filter((row) => row.masterOrderId === order._id).sort(newestFirst),
  };
}

function orderRow(order) {
  const items = order.subOrders.flatMap((sub) => sub.items);
  return {
    _id: order._id, orderNumber: order.orderNumber, createdAt: order.createdAt, grandTotal: order.grandTotal, paymentStatus: order.paymentStatus, status: overallStatus(order),
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0), firstItem: items[0] ? { title: items[0].title, image: items[0].image } : null,
    items: items.map(({ productId, title, image, quantity }) => ({ productId, title, image, quantity })),
  };
}

function nextOrderNumber(db) {
  const top = Math.max(...db.masterOrders.map((order) => Number(order.orderNumber.split("-").pop()) || 0), 10470);
  return `GB-${new Date().getFullYear()}-${top + 1}`;
}

function paymentStart(db, order, user) {
  if (order.payment.gateway === "phonepe") {
    const back = order.redirectUrl || "/payment/return";
    return { orderId: order._id, orderNumber: order.orderNumber, grandTotal: order.grandTotal, paymentGateway: "phonepe", holdExpiresAt: order.holdExpiresAt, phonepe: { redirectUrl: `${back}${back.includes("?") ? "&" : "?"}orderId=${order._id}` } };
  }
  order.payment.razorpayOrderId = `order_${oid().slice(-14)}`;
  return {
    orderId: order._id, orderNumber: order.orderNumber, grandTotal: order.grandTotal, paymentGateway: "razorpay", holdExpiresAt: order.holdExpiresAt,
    razorpay: { keyId: db.config.razorpayKeyId, orderId: order.payment.razorpayOrderId, amount: order.grandTotal * 100, currency: "INR", name: "Gadget Baba", prefill: { name: user.name, email: user.email, contact: user.phone } },
  };
}

// Payment confirmed: sub-orders go to the sellers, the coupon is used, the cart is cleared
// and the affiliate earns a pending commission.
function markPaid(db, order) {
  if (order.paymentStatus === "paid") return;
  order.paymentStatus = "paid";
  order.payment = { ...order.payment, status: "paid", paidAt: now() };
  for (const sub of order.subOrders) {
    sub.orderStatus = "received";
    sub.statusHistory = [{ status: "received", note: "", timestamp: now() }];
  }
  const coupon = db.coupons.find((item) => item.code === order.couponCode);
  if (coupon) coupon.used += 1;
  const cart = db.carts[order.customerId];
  if (cart) {
    const bought = new Set(order.subOrders.flatMap((sub) => sub.items.map((item) => item.productId)));
    cart.items = cart.items.filter((item) => !bought.has(item.productId));
    cart.couponCode = "";
  }
  const affiliate = order.referral && db.affiliateProfiles.find((item) => item.referralCode === order.referral);
  if (affiliate) {
    for (const sub of order.subOrders) {
      const share = order.itemsTotal ? sub.subTotal - Math.round((order.couponDiscount * sub.subTotal) / order.itemsTotal) : sub.subTotal;
      db.affiliateCommissions.push({
        _id: oid(), affiliateId: affiliate._id, masterOrderId: order._id, orderNumber: order.orderNumber, subOrderId: sub._id, items: sub.items.map((item) => item.title),
        orderAmount: share, amount: Math.round((share * affiliate.commissionPercent) / 100), status: "pending", createdAt: now(),
      });
    }
  }
}

// Commission is approved once the item is delivered and the return window has passed.
function settleCommissions(db) {
  for (const row of db.affiliateCommissions) {
    if (!["pending", "approved"].includes(row.status)) continue;
    const order = byId(db.masterOrders, row.masterOrderId);
    const sub = order && order.subOrders.find((item) => item._id === row.subOrderId);
    if (!sub) continue;
    if (["cancelled", "returned"].includes(sub.orderStatus)) row.status = "cancelled";
    else if (row.status === "pending" && sub.orderStatus === "delivered" && Date.now() > windowEnd(db, sub).getTime()) row.status = "approved";
  }
}

// ---- 1. auth ---------------------------------------------------------------

route("POST", "/auth/otp/send", { public: true, write: true }, ({ db, body, user }) => {
  const target = String(body.phone || body.identifier || "").trim();
  check([
    [!str(target, 3), "phone", "phone or identifier is required"],
    [body.phone && !PHONE_RE.test(String(body.phone)), "phone", "phone must be a valid mobile number"],
    [!OTP_PURPOSES.includes(body.purpose), "purpose", `purpose must be one of ${OTP_PURPOSES.join(", ")}`],
  ]);
  const existing = findUser(db, target);
  if (body.purpose === "register" && existing) throw new Fail(409, "This mobile number already has an account. Log in instead.");
  if (body.purpose === "login" && !existing) throw new Fail(404, "No account with this mobile number. Sign up first.");
  if (body.purpose === "change_phone" && !user) throw new Fail(401, "Authentication required");
  if (body.purpose === "change_phone" && existing) throw new Fail(409, "This mobile number is already used by another account");
  const key = `${target.toLowerCase()}|${body.purpose}`;
  const last = db.otpSent[key] || 0;
  if (Date.now() - last < 30 * 1000) throw new Fail(429, `Wait ${Math.ceil((30 * 1000 - (Date.now() - last)) / 1000)} seconds before asking for another code`, undefined, "OTP_RATE_LIMITED");
  db.otpSent[key] = Date.now();
  return ok("OTP sent", { expiresIn: 300, resendIn: 30 });
});

route("POST", "/auth/otp/verify", { public: true, write: true }, ({ db, body, user: caller }) => {
  const target = String(body.phone || body.identifier || "").trim();
  check([[!str(target, 3), "phone", "phone or identifier is required"], [!otpOk(body.otp), "otp", "otp must be 6 digits"], [!OTP_PURPOSES.includes(body.purpose), "purpose", "purpose is not valid"]]);
  if (body.otp === "000000") throw new Fail(400, "That code is not right. Check the SMS and try again.", undefined, "OTP_INVALID");
  let user = findUser(db, target);
  if (body.purpose === "register") {
    if (user) return signIn(db, user, "Logged in", { isNewUser: false });
    check([
      [!PHONE_RE.test(target), "phone", "phone must be a valid mobile number"],
      [!str(body.name, 2, 120), "name", "name must be 2-120 characters"],
      [given(body.email) && body.email !== "" && !EMAIL_RE.test(String(body.email).trim()), "email", "email must be valid"],
    ]);
    const email = String(body.email || "").trim().toLowerCase();
    if (email && db.users.some((item) => item.email === email)) throw new Fail(409, "This email already has an account");
    user = { _id: oid(), name: body.name.trim(), email, phone: target, roleType: "customer", isActive: true, phoneVerified: true, emailVerified: false, hasPassword: false, createdAt: now() };
    db.users.push(user);
    return signIn(db, user, email ? "Account created. We sent a code to confirm your email." : "Account created", { isNewUser: true });
  }
  if (body.purpose === "change_phone") {
    if (!caller) throw new Fail(401, "Authentication required");
    caller.phone = target;
    caller.phoneVerified = true;
    return ok("Mobile number changed", sessionUser(db, caller));
  }
  if (!user) throw new Fail(404, "No account found for this number or email");
  if (body.purpose === "login") return signIn(db, user, "Logged in");
  if (["reset_password", "password_reset"].includes(body.purpose)) return ok("Code verified", { resetToken: `mockreset.${user._id}` });
  if (body.purpose === "verify_email") user.emailVerified = true;
  if (body.purpose === "verify_phone") user.phoneVerified = true;
  return ok(body.purpose === "verify_email" ? "Email verified" : "Mobile number verified", sessionUser(db, user));
});

route("POST", "/auth/login", { public: true }, ({ db, body }) => {
  check([[!str(body.identifier, 3), "identifier", "email or phone is required"], [!str(body.password, 1), "password", "password is required"]]);
  const user = findUser(db, body.identifier);
  if (!user) throw new Fail(401, "Wrong email, mobile number or password");
  if (!user.hasPassword) throw new Fail(400, "This account does not have a password yet. Log in with an OTP, then set one in your profile.");
  return signIn(db, user, "Logged in");
});

route("GET", "/auth/me", {}, ({ db, user }) => ok("Current user retrieved", sessionUser(db, user)));

route("POST", "/auth/refresh-token", { public: true }, ({ db, body }) => {
  const [kind, userId] = String(body.refreshToken || "").split(".");
  const user = kind === "mockrefresh" ? byId(db.users, userId) : null;
  if (!user) throw new Fail(401, "Invalid refresh token");
  return signIn(db, user, "Token refreshed");
});

route("POST", "/auth/logout", {}, () => ok("Logged out", null));

route("POST", "/auth/forgot-password", { public: true, write: true }, ({ db, body }) => {
  check([[!str(body.identifier, 3), "identifier", "identifier is required, email or phone"]]);
  const user = findUser(db, body.identifier);
  if (user) db.otpSent[`${String(body.identifier).trim().toLowerCase()}|reset_password`] = Date.now();
  return ok("If an account exists, we sent a 6-digit code to it", { expiresIn: 300 });
});

route("POST", "/auth/reset-password", { public: true, write: true }, ({ db, body }) => {
  check([[!strongPassword(body.newPassword), "newPassword", PASSWORD_MESSAGE]]);
  let user;
  if (body.resetToken) {
    const [kind, userId] = String(body.resetToken).split(".");
    user = kind === "mockreset" ? byId(db.users, userId) : null;
    if (!user) throw new Fail(400, "This reset link is invalid or has expired");
  } else {
    check([[!str(body.identifier, 3), "identifier", "identifier or resetToken is required"], [!otpOk(body.otp), "otp", "otp must be 6 digits"]]);
    if (body.otp === "000000") throw new Fail(400, "That code is not right", undefined, "OTP_INVALID");
    user = findUser(db, body.identifier);
    if (!user) throw new Fail(400, "That code is not right", undefined, "OTP_INVALID");
  }
  user.hasPassword = true;
  return ok("Password changed. Log in with the new password.", null);
});

route("POST", "/auth/email/verify", { public: true, write: true }, ({ db, body }) => {
  const [kind, userId] = String(body.token || "").split(".");
  const user = kind === "mockverify" ? byId(db.users, userId) : null;
  if (!user) throw new Fail(400, "This link is invalid or has expired");
  user.emailVerified = true;
  return ok("Email verified", null);
});

// ---- 2. profile and addresses ----------------------------------------------

route("PUT", "/me/profile", { write: true }, ({ db, body, user }) => {
  const email = given(body.email) ? String(body.email).trim().toLowerCase() : user.email;
  check([
    [given(body.name) && !str(body.name, 2, 120), "name", "name must be 2-120 characters"],
    [given(body.email) && email !== "" && !EMAIL_RE.test(email), "email", "email must be valid"],
    [given(body.phone) && !PHONE_RE.test(String(body.phone)), "phone", "phone must be a valid mobile number"],
    [given(body.password) && !strongPassword(body.password), "password", PASSWORD_MESSAGE],
  ]);
  if (email && email !== user.email && db.users.some((item) => item._id !== user._id && item.email === email)) throw new Fail(409, "This email is used by another account");
  if (given(body.phone) && db.users.some((item) => item._id !== user._id && digits10(item.phone) === digits10(body.phone))) throw new Fail(409, "This mobile number is used by another account");
  if (given(body.name)) user.name = body.name.trim();
  let message = "Profile saved";
  if (email !== user.email) {
    user.email = email;
    user.emailVerified = false;
    if (email) message = "Profile saved. Confirm your new email with the code we sent.";
  }
  if (given(body.phone) && digits10(body.phone) !== digits10(user.phone)) {
    user.phone = body.phone;
    user.phoneVerified = false;
  }
  if (given(body.password)) user.hasPassword = true;
  return ok(message, sessionUser(db, user));
});

const myAddresses = (db, user) => db.addresses.filter((item) => item.userId === user._id).sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || newestFirst(a, b));
const myAddress = (db, user, addressId) => {
  const row = db.addresses.find((item) => item._id === addressId && item.userId === user._id);
  if (!row) throw new Fail(404, "Address not found");
  return row;
};
function addressRules(body, partial) {
  const need = (key) => !partial || given(body[key]);
  return [
    [given(body.label) && !["home", "work", "other"].includes(body.label), "label", "label must be home, work or other"],
    [need("fullName") && !str(body.fullName, 2, 120), "fullName", "fullName must be 2-120 characters"],
    [need("phone") && !PHONE_RE.test(String(body.phone || "")), "phone", "phone must be a valid mobile number"],
    [need("line1") && !str(body.line1, 3), "line1", "line1 is required"],
    [need("city") && !str(body.city, 2), "city", "city is required"],
    [need("state") && !str(body.state, 2), "state", "state is required"],
    [need("pincode") && !/^\d{6}$/.test(String(body.pincode || "")), "pincode", "pincode must be 6 digits"],
  ];
}
const ADDRESS_FIELDS = ["label", "fullName", "phone", "line1", "line2", "landmark", "city", "state", "pincode", "country"];

// Demo data: any current password is accepted, like any password at login.
route("PATCH", "/auth/change-password", { write: true }, ({ body, user }) => {
  check([
    [!str(body.currentPassword, 1), "currentPassword", "currentPassword is required"],
    [!strongPassword(body.newPassword), "newPassword", PASSWORD_MESSAGE],
  ]);
  if (!user.hasPassword) throw new Fail(400, "Current password is incorrect");
  return ok("Password updated successfully", null);
});

route("GET", "/me/addresses", {}, ({ db, user }) => ok("Addresses retrieved", myAddresses(db, user)));

route("POST", "/me/addresses", { write: true }, ({ db, body, user }) => {
  check(addressRules(body, false));
  const mine = myAddresses(db, user);
  if (mine.length >= 10) throw new Fail(400, "You can save up to 10 addresses. Remove one first.");
  const row = { _id: oid(), userId: user._id, label: "home", line2: "", landmark: "", country: "India", createdAt: now(), isDefault: false };
  for (const key of ADDRESS_FIELDS) if (given(body[key])) row[key] = typeof body[key] === "string" ? body[key].trim() : body[key];
  row.isDefault = mine.length === 0 || body.isDefault === true;
  if (row.isDefault) for (const item of mine) item.isDefault = false;
  db.addresses.push(row);
  return ok("Address saved", row, { statusCode: 201 });
});

route("PUT", "/me/addresses/:addressId", { write: true }, ({ db, params, body, user }) => {
  const row = myAddress(db, user, params.addressId);
  check(addressRules(body, true));
  for (const key of ADDRESS_FIELDS) if (given(body[key])) row[key] = typeof body[key] === "string" ? body[key].trim() : body[key];
  if (body.isDefault === true) {
    for (const item of myAddresses(db, user)) item.isDefault = false;
    row.isDefault = true;
  }
  return ok("Address updated", row);
});

route("DELETE", "/me/addresses/:addressId", { write: true }, ({ db, params, user }) => {
  const row = myAddress(db, user, params.addressId);
  db.addresses = db.addresses.filter((item) => item._id !== row._id);
  const rest = myAddresses(db, user);
  if (row.isDefault && rest.length) rest.sort(newestFirst)[0].isDefault = true;
  return ok("Address removed", null);
});

route("PATCH", "/me/addresses/:addressId/default", { write: true }, ({ db, params, user }) => {
  const row = myAddress(db, user, params.addressId);
  for (const item of myAddresses(db, user)) item.isDefault = item._id === row._id;
  return ok("Default address changed", row);
});

// ---- 3. catalog ------------------------------------------------------------

route("GET", "/config/public", { public: true }, ({ db }) => {
  const { flatShippingRate, freeShippingThreshold, enabledGateways, razorpayKeyId, returnWindowDays, supportEmail, supportPhone, maxOrderQtyPerItem } = db.config;
  return ok("Config retrieved", { flatShippingRate, freeShippingThreshold, enabledGateways, razorpayKeyId, returnWindowDays, supportEmail, supportPhone, maxOrderQtyPerItem });
});

route("GET", "/home", { public: true }, ({ db }) => {
  const live = db.products.filter((item) => isLive(db, item));
  const top = (list, by) => [...list].sort(by).slice(0, 8).map((item) => card(db, item));
  return ok("Home feed retrieved", {
    deals: top(live.filter((item) => item.stock > 0), (a, b) => discountOf(b) - discountOf(a)),
    bestSellers: top(live, (a, b) => b.ratingCount - a.ratingCount),
    newArrivals: top(live, newestFirst),
    categories: db.categories.filter((item) => item.isActive && !item.parentId).map(({ _id, name, slug, image }) => ({ _id, name, slug, image })),
  });
});

route("GET", "/categories", { public: true }, ({ db }) => {
  const active = db.categories.filter((item) => item.isActive);
  return ok("Categories retrieved", active.filter((item) => !item.parentId).map(({ _id, name, slug, image }) => ({
    _id, name, slug, image, children: active.filter((child) => child.parentId === _id).map((child) => ({ _id: child._id, name: child.name, slug: child.slug })),
  })));
});

route("GET", "/products", { public: true }, ({ db, query }) => {
  const sort = query.sort || "relevance";
  check([
    [!SORTS.includes(sort), "sort", `sort must be one of ${SORTS.join(", ")}`],
    [query.categoryId && !isId(query.categoryId), "categoryId", "categoryId must be a valid id"],
    [query.subCategoryId && !isId(query.subCategoryId), "subCategoryId", "subCategoryId must be a valid id"],
    [query.inStock && !["true", "false"].includes(query.inStock), "inStock", "inStock must be true or false"],
  ]);
  const words = String(query.search || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const categoryName = (item) => [byId(db.categories, item.categoryId)?.name, byId(db.categories, item.subCategoryId)?.name].join(" ");
  const score = (item) => {
    const hay = `${item.title} ${item.brand} ${categoryName(item)}`.toLowerCase();
    return words.reduce((sum, word) => sum + (hay.includes(word) ? (item.title.toLowerCase().includes(word) ? 2 : 1) : 0), 0);
  };
  const brands = String(query.brand || "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  const min = Number(query.minPrice) || 0;
  const max = Number(query.maxPrice) || Infinity;
  let rows = db.products.filter((item) => isLive(db, item))
    .filter((item) => !words.length || words.every((word) => `${item.title} ${item.brand} ${categoryName(item)}`.toLowerCase().includes(word)))
    .filter((item) => !query.categoryId || item.categoryId === query.categoryId || item.subCategoryId === query.categoryId)
    .filter((item) => !query.subCategoryId || item.subCategoryId === query.subCategoryId)
    .filter((item) => !query.vendorId || item.vendorId === query.vendorId)
    .filter((item) => !query.minDiscount || discountOf(item) >= Number(query.minDiscount))
    .filter((item) => query.inStock !== "true" || item.stock > 0);
  // Facets describe the result before the brand and price filters, so the filter panel keeps its options.
  const brandCounts = new Map();
  for (const item of rows) brandCounts.set(item.brand, (brandCounts.get(item.brand) || 0) + 1);
  const prices = rows.map((item) => item.sellingPrice);
  const categoryCounts = new Map();
  for (const item of rows) categoryCounts.set(item.categoryId, (categoryCounts.get(item.categoryId) || 0) + 1);
  rows = rows.filter((item) => (!brands.length || brands.includes(item.brand.toLowerCase())) && item.sellingPrice >= min && item.sellingPrice <= max);
  const order = {
    relevance: (a, b) => (words.length ? score(b) - score(a) : 0) || b.ratingCount - a.ratingCount,
    price_asc: (a, b) => a.sellingPrice - b.sellingPrice,
    price_desc: (a, b) => b.sellingPrice - a.sellingPrice,
    newest: newestFirst,
    discount: (a, b) => discountOf(b) - discountOf(a),
    rating: (a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount,
  }[sort];
  rows.sort(order);
  const { data, meta } = paginate(rows.map((item) => card(db, item)), query, 24);
  meta.facets = {
    brands: [...brandCounts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
    price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    categories: [...categoryCounts].map(([key, count]) => ({ ...categoryRef(db, key), count })),
  };
  return ok("Products retrieved", data, { meta });
});

route("GET", "/products/:productId", { public: true }, ({ db, params }) => ok("Product retrieved", detail(db, liveProduct(db, params.productId))));

route("GET", "/products/:productId/reviews", { public: true }, ({ db, params, query }) => {
  const product = liveProduct(db, params.productId);
  const rows = db.reviews.filter((item) => item.productId === product._id).sort(newestFirst).map(({ userId, ...rest }) => rest);
  const { data, meta } = paginate(rows, query, 10);
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of rows) breakdown[row.rating] += 1;
  meta.average = product.rating;
  meta.ratingCount = product.ratingCount;
  meta.breakdown = breakdown;
  return ok("Reviews retrieved", data, { meta });
});

route("POST", "/products/:productId/reviews", { write: true }, ({ db, params, body, user }) => {
  const product = liveProduct(db, params.productId);
  check([
    [!(Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5), "rating", "rating must be a whole number from 1 to 5"],
    [given(body.title) && String(body.title).length > 100, "title", "title can be at most 100 characters"],
    [given(body.comment) && String(body.comment).length > 2000, "comment", "comment can be at most 2000 characters"],
  ]);
  const bought = db.masterOrders.some((order) => order.customerId === user._id && order.subOrders.some((sub) => ["delivered", "return_requested", "returned"].includes(sub.orderStatus) && sub.items.some((item) => item.productId === product._id)));
  if (!bought) throw new Fail(403, "You can review a product after it is delivered to you");
  if (db.reviews.some((item) => item.productId === product._id && item.userId === user._id)) throw new Fail(409, "You have already reviewed this product");
  const row = { _id: oid(), productId: product._id, userId: user._id, name: user.name, rating: body.rating, title: String(body.title || "").trim(), comment: String(body.comment || "").trim(), verifiedPurchase: true, createdAt: now() };
  db.reviews.push(row);
  product.rating = Math.round(((product.rating * product.ratingCount + row.rating) / (product.ratingCount + 1)) * 10) / 10;
  product.ratingCount += 1;
  const { userId, ...view } = row;
  return ok("Thanks for your review", view, { statusCode: 201 });
});

// ---- 4. cart and wishlist --------------------------------------------------

route("GET", "/cart", {}, ({ db, user }) => ok("Cart retrieved", cartView(db, user)));

route("POST", "/cart/items", { write: true }, ({ db, body, user }) => {
  putInCart(db, user, body.productId, given(body.quantity) ? body.quantity : 1, "add");
  return ok("Added to cart", cartView(db, user));
});

route("PATCH", "/cart/items/:productId", { write: true }, ({ db, params, body, user }) => {
  putInCart(db, user, params.productId, body.quantity, "set");
  return ok(body.quantity === 0 ? "Removed from cart" : "Cart updated", cartView(db, user));
});

route("DELETE", "/cart/items/:itemId", { write: true }, ({ db, params, user }) => {
  const cart = cartOf(db, user);
  const before = cart.items.length;
  cart.items = cart.items.filter((item) => item._id !== params.itemId && item.productId !== params.itemId);
  if (cart.items.length === before) throw new Fail(404, "This item is not in your cart");
  return ok("Removed from cart", cartView(db, user));
});

route("POST", "/cart/merge", { write: true }, ({ db, body, user }) => {
  check([[!Array.isArray(body.items), "items", "items must be an array of { productId, quantity }"]]);
  const cart = cartOf(db, user);
  const dropped = [];
  for (const entry of body.items) {
    const product = isId(entry?.productId) ? byId(db.products, entry.productId) : null;
    if (!isLive(db, product) || product.stock <= 0) {
      dropped.push({ productId: entry?.productId, reason: product ? "out_of_stock" : "unavailable" });
      continue;
    }
    const line = cart.items.find((item) => item.productId === product._id);
    const quantity = Math.min((line?.quantity || 0) + Math.max(1, Number.parseInt(entry.quantity, 10) || 1), maxPerOrder(db, product));
    if (line) line.quantity = quantity;
    else cart.items.push({ _id: oid(), productId: product._id, quantity, priceAtAdd: product.sellingPrice });
  }
  return ok(dropped.length ? `Cart merged. ${dropped.length} item(s) are no longer available.` : "Cart merged", { ...cartView(db, user), dropped });
});

route("POST", "/cart/coupon", { write: true }, ({ db, body, user }) => {
  const code = String(body.code || body.couponCode || "").trim().toUpperCase();
  check([[!code, "code", "code is required"]]);
  const view = cartView(db, user);
  if (!view.items.length) throw new Fail(400, "Add items to your cart first", undefined, "COUPON_INVALID");
  const result = couponCheck(db, code, view.totals.itemsTotal);
  if (!result.ok) throw new Fail(400, result.reason, undefined, "COUPON_INVALID");
  cartOf(db, user).couponCode = code;
  return ok(`${code} applied. You save ₹${result.discount.toLocaleString("en-IN")}`, cartView(db, user));
});

route("DELETE", "/cart/coupon", { write: true }, ({ db, user }) => {
  cartOf(db, user).couponCode = "";
  return ok("Coupon removed", cartView(db, user));
});

const wishOf = (db, user) => {
  db.wishlists[user._id] = db.wishlists[user._id] || [];
  return db.wishlists[user._id];
};

route("GET", "/wishlist", {}, ({ db, user }) => ok("Wishlist retrieved", wishOf(db, user).map((key) => byId(db.products, key)).filter((item) => isLive(db, item)).map((item) => card(db, item))));

route("POST", "/wishlist", { write: true }, ({ db, body, user }) => {
  check([[!isId(body.productId), "productId", "productId must be a valid id"]]);
  const product = liveProduct(db, body.productId);
  const list = wishOf(db, user);
  if (!list.includes(product._id)) list.push(product._id);
  return ok("Saved to wishlist", { productIds: list });
});

route("DELETE", "/wishlist/:productId", { write: true }, ({ db, params, user }) => {
  db.wishlists[user._id] = wishOf(db, user).filter((key) => key !== params.productId);
  return ok("Removed from wishlist", { productIds: db.wishlists[user._id] });
});

// ---- 5. checkout, payment and orders ---------------------------------------

const customerOnly = (user) => {
  if (user.roleType !== "customer") throw new Fail(403, "Only customer accounts can place orders");
};

route("POST", "/checkout", { write: true }, ({ db, body, user, headers }) => {
  customerOnly(user);
  const key = headers["Idempotency-Key"] || "";
  if (key) {
    const same = db.masterOrders.find((order) => order.customerId === user._id && order.idempotencyKey === key);
    if (same) return ok("Checkout already started", paymentStart(db, same, user));
  }
  check([
    [!isId(body.addressId), "addressId", "addressId is required"],
    [!db.config.enabledGateways.includes(body.paymentGateway), "paymentGateway", `paymentGateway must be one of ${db.config.enabledGateways.join(", ")}`],
  ]);
  const address = myAddress(db, user, body.addressId);
  const cart = cartOf(db, user);
  const view = cartView(db, user);
  if (!view.items.length) throw new Fail(400, "Your cart is empty");
  const changed = view.items.filter((item) => item.issue === "price_changed");
  if (changed.length) {
    for (const line of cart.items) line.priceAtAdd = byId(db.products, line.productId).sellingPrice;
    throw new Fail(409, `The price of ${changed.map((item) => item.title).join(", ")} changed. Check your cart and try again.`, undefined, "PRICE_CHANGED", cartView(db, user));
  }
  const short = view.items.filter((item) => item.issue === "out_of_stock");
  if (short.length) throw new Fail(409, `${short.map((item) => item.title).join(", ")} ${short.length > 1 ? "are" : "is"} out of stock or short. Update your cart.`, undefined, "OUT_OF_STOCK", view);
  if (view.couponIssue) throw new Fail(400, `${view.couponCode}: ${view.couponIssue}. Remove it to continue.`, undefined, "COUPON_INVALID", view);

  let referral = null;
  const [kind, code, expires] = String(body.referral || "").split(".");
  if (kind === "attr" && Date.now() < Number(expires)) {
    const affiliate = db.affiliateProfiles.find((item) => item.referralCode === code && item.status === "active");
    if (affiliate && affiliate.userId !== user._id) referral = code;
  }

  const groups = new Map();
  for (const item of view.items) {
    const product = byId(db.products, item.productId);
    product.stock -= item.quantity;
    const line = { productId: item.productId, title: item.title, image: item.image, quantity: item.quantity, unitPrice: item.sellingPrice, mrp: item.mrp, totalPrice: item.lineTotal };
    groups.set(product.vendorId, [...(groups.get(product.vendorId) || []), line]);
  }
  const subOrders = [...groups].map(([vendorId, items]) => ({
    _id: oid(), vendorId, items, subTotal: items.reduce((sum, item) => sum + item.totalPrice, 0), orderStatus: "awaiting_payment", statusHistory: [],
    deliveryPartner: "", trackingNumber: "", trackingUrl: "", deliveredAt: null, cancellationReason: "",
  }));
  const { fullName, phone, line1, line2, landmark, city, state, pincode, country } = address;
  const order = {
    _id: oid(), orderNumber: nextOrderNumber(db), customerId: user._id, createdAt: now(), shippingAddress: { fullName, phone, line1, line2, landmark, city, state, pincode, country },
    subOrders, itemsTotal: view.totals.itemsTotal, mrpTotal: view.totals.mrpTotal, couponCode: view.totals.couponDiscount ? view.couponCode : "", couponDiscount: view.totals.couponDiscount,
    shipping: view.totals.shipping, grandTotal: view.totals.grandTotal, paymentStatus: "pending", payment: { gateway: body.paymentGateway, status: "pending", paidAt: null },
    referral, holdExpiresAt: new Date(Date.now() + HOLD_MS).toISOString(), idempotencyKey: key, redirectUrl: body.redirectUrl || "",
  };
  db.masterOrders.push(order);
  return ok("Checkout started. Stock is held for 15 minutes.", paymentStart(db, order, user), { statusCode: 201 });
});

route("POST", "/payments/razorpay/verify", { write: true }, ({ db, body, user }) => {
  const order = db.masterOrders.find((item) => item.customerId === user._id && (item._id === body.orderId || item.payment.razorpayOrderId === body.razorpay_order_id));
  if (!order) throw new Fail(404, "Order not found");
  if (order.paymentStatus === "paid") return ok("Payment already confirmed", orderView(db, order));
  check([[!str(body.razorpay_payment_id, 3), "razorpay_payment_id", "razorpay_payment_id is required"], [!str(body.razorpay_signature, 3), "razorpay_signature", "razorpay_signature is required"]]);
  if (body.razorpay_signature !== `mock_sig_${order.payment.razorpayOrderId}`) {
    order.paymentStatus = "failed";
    order.payment.status = "failed";
    throw new Fail(400, "We could not confirm this payment. No money was taken; try again.", undefined, "PAYMENT_FAILED");
  }
  if (Date.now() > new Date(order.holdExpiresAt).getTime()) throw new Fail(409, "The 15-minute stock hold ended before the payment. Any amount taken will be refunded.");
  order.payment.razorpayPaymentId = body.razorpay_payment_id;
  markPaid(db, order);
  return ok("Payment confirmed. Your order is placed.", orderView(db, order));
});

route("GET", "/payments/phonepe/status/:orderId", { write: true }, ({ db, params, user }) => {
  const order = myOrder(db, user, params.orderId);
  if (order.paymentStatus === "pending" && order.payment.gateway === "phonepe" && Date.now() < new Date(order.holdExpiresAt).getTime()) markPaid(db, order);
  const status = order.paymentStatus === "paid" ? "paid" : order.paymentStatus === "pending" ? "pending" : "failed";
  return ok(`Payment ${status}`, { status, order: orderView(db, order) });
});

route("POST", "/orders/:orderId/payment/retry", { write: true }, ({ db, params, body, user }) => {
  const order = myOrder(db, user, params.orderId);
  check([[!db.config.enabledGateways.includes(body.paymentGateway), "paymentGateway", "paymentGateway must be razorpay or phonepe"]]);
  if (order.paymentStatus === "paid") throw new Fail(409, "This order is already paid");
  if (!order.holdExpiresAt || Date.now() > new Date(order.holdExpiresAt).getTime()) throw new Fail(409, "The 15-minute stock hold has ended. Add the items to your cart and order again.");
  order.payment = { ...order.payment, gateway: body.paymentGateway, status: "pending" };
  order.paymentStatus = "pending";
  return ok("Payment restarted", paymentStart(db, order, user));
});

route("GET", "/orders", {}, ({ db, query, user }) => {
  check([[query.status && !["active", "delivered", "cancelled", "returned"].includes(query.status), "status", "status must be active, delivered, cancelled or returned"]]);
  const match = { active: ["active", "payment_pending"], delivered: ["delivered"], cancelled: ["cancelled", "payment_expired"], returned: ["return_requested", "returned"] }[query.status];
  const rows = db.masterOrders.filter((order) => order.customerId === user._id).map(orderRow).filter((row) => !match || match.includes(row.status)).sort(newestFirst);
  const { data, meta } = paginate(rows, query, 10);
  return ok("Orders retrieved", data, { meta });
});

route("GET", "/orders/track", { public: true }, ({ db, query }) => {
  check([[!str(query.orderNumber, 3), "orderNumber", "orderNumber is required"], [digits10(query.phone).length !== 10, "phone", "phone must be a 10-digit mobile number"]]);
  const order = db.masterOrders.find((item) => item.orderNumber.toLowerCase() === String(query.orderNumber).trim().toLowerCase());
  const customer = order && byId(db.users, order.customerId);
  if (!order || ![order.shippingAddress.phone, customer?.phone].some((phone) => digits10(phone) === digits10(query.phone))) {
    throw new Fail(404, "No order matches that order number and mobile number");
  }
  return ok("Tracking retrieved", {
    orderNumber: order.orderNumber, createdAt: order.createdAt, status: overallStatus(order),
    subOrders: order.subOrders.map((sub) => ({ seller: { storeName: byId(db.vendors, sub.vendorId)?.storeName || "" }, itemCount: sub.items.reduce((sum, item) => sum + item.quantity, 0), orderStatus: sub.orderStatus, deliveryPartner: sub.deliveryPartner, trackingNumber: sub.trackingNumber, trackingUrl: sub.trackingUrl, statusHistory: sub.statusHistory })),
  });
});

route("GET", "/orders/:orderId", {}, ({ db, params, user }) => ok("Order retrieved", orderView(db, myOrder(db, user, params.orderId))));

route("POST", "/orders/:orderId/cancel", { write: true }, ({ db, params, body, user }) => {
  const order = myOrder(db, user, params.orderId);
  check([
    [!str(body.reason, 3, 300), "reason", "reason must be 3-300 characters"],
    [given(body.subOrderIds) && !(Array.isArray(body.subOrderIds) && body.subOrderIds.every(isId)), "subOrderIds", "subOrderIds must be an array of ids"],
  ]);
  if (order.paymentStatus !== "paid") throw new Fail(409, "Only paid orders can be cancelled");
  const chosen = body.subOrderIds?.length ? order.subOrders.filter((sub) => body.subOrderIds.includes(sub._id)) : order.subOrders.filter((sub) => CANCELLABLE.includes(sub.orderStatus));
  if (!chosen.length) throw new Fail(409, "Nothing in this order can be cancelled now");
  const late = chosen.find((sub) => !CANCELLABLE.includes(sub.orderStatus));
  if (late) throw new Fail(409, "A courier is already assigned to part of this order, so it cannot be cancelled. Return it after delivery instead.");
  let refund = 0;
  for (const sub of chosen) {
    for (const item of sub.items) {
      const product = byId(db.products, item.productId);
      if (product) product.stock += item.quantity;
    }
    sub.orderStatus = "cancelled";
    sub.cancellationReason = body.reason.trim();
    sub.statusHistory.push({ status: "cancelled", note: body.reason.trim(), role: "customer", timestamp: now() });
    refund += order.itemsTotal ? sub.subTotal - Math.round((order.couponDiscount * sub.subTotal) / order.itemsTotal) : sub.subTotal;
    for (const row of db.affiliateCommissions.filter((entry) => entry.subOrderId === sub._id && entry.status === "pending")) row.status = "cancelled";
  }
  if (order.subOrders.every((sub) => sub.orderStatus === "cancelled")) {
    refund += order.shipping;
    order.paymentStatus = "refunded";
    order.payment.status = "refunded";
  }
  return ok(`Cancelled. ₹${refund.toLocaleString("en-IN")} will go back to your ${order.payment.gateway === "phonepe" ? "PhonePe" : "original payment method"} in 5-7 working days.`, orderView(db, order));
});

route("POST", "/orders/:orderId/returns", { write: true }, ({ db, params, body, user }) => {
  const order = myOrder(db, user, params.orderId);
  check([
    [!isId(body.subOrderId), "subOrderId", "subOrderId is required"],
    [!RETURN_REASONS.includes(body.reason), "reason", `reason must be one of ${RETURN_REASONS.join(", ")}`],
    [given(body.comment) && String(body.comment).length > 500, "comment", "comment can be at most 500 characters"],
    [given(body.items) && !(Array.isArray(body.items) && body.items.every((item) => isId(item?.productId) && Number.isInteger(item?.quantity) && item.quantity >= 1)), "items", "items must be [{ productId, quantity }]"],
    [given(body.images) && !(Array.isArray(body.images) && body.images.length <= 5), "images", "add at most 5 images"],
  ]);
  const sub = order.subOrders.find((item) => item._id === body.subOrderId);
  if (!sub) throw new Fail(404, "This part of the order was not found");
  if (sub.orderStatus !== "delivered") throw new Fail(409, "Only delivered items can be returned");
  const ends = windowEnd(db, sub);
  if (!ends || Date.now() > ends.getTime()) throw new Fail(409, `The return window closed on ${ends ? ends.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "delivery"}`);
  if (db.returns.some((row) => row.subOrderId === sub._id && !["rejected", "refunded"].includes(row.status))) throw new Fail(409, "A return is already open for these items");
  const wanted = body.items?.length ? body.items : sub.items.map((item) => ({ productId: item.productId, quantity: item.quantity }));
  const items = wanted.map((entry) => {
    const line = sub.items.find((item) => item.productId === entry.productId);
    if (!line || entry.quantity > line.quantity) throw new Fail(400, "Choose items and quantities from this order");
    return { productId: line.productId, title: line.title, image: line.image, quantity: entry.quantity, unitPrice: line.unitPrice };
  });
  const count = db.returns.length + 4;
  const row = {
    _id: oid(), returnNumber: `RT-${new Date().getFullYear()}-${String(count).padStart(4, "0")}`, masterOrderId: order._id, subOrderId: sub._id, customerId: user._id, items,
    reason: body.reason, comment: String(body.comment || "").trim(), images: body.images || [], status: "requested", refundAmount: items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    remarks: "", createdAt: now(), history: [{ status: "requested", timestamp: now() }],
  };
  db.returns.push(row);
  sub.orderStatus = "return_requested";
  sub.statusHistory.push({ status: "return_requested", note: body.reason, role: "customer", timestamp: now() });
  return ok("Return requested. GadgetBaba replies within 2 working days.", row, { statusCode: 201 });
});

// ---- 6. affiliate ----------------------------------------------------------

const myAffiliate = (db, user) => {
  const profile = affiliateOf(db, user);
  if (!profile) throw new Fail(404, "Join the affiliate program first", undefined, "NOT_AFFILIATE");
  return profile;
};
const maskedPayout = (details) => (details ? {
  status: "added", accountHolderName: details.accountHolderName, accountNumberLast4: details.accountNumber ? details.accountNumber.slice(-4) : "", ifsc: details.ifsc || "",
  upiId: details.upiId ? details.upiId.replace(/^(.{2}).*(@.*)$/, "$1***$2") : "", panLast4: details.pan ? details.pan.slice(-4) : "",
} : { status: "missing" });

route("POST", "/affiliate/join", { write: true }, ({ db, user }) => {
  customerOnly(user);
  if (affiliateOf(db, user)) throw new Fail(409, "You are already in the affiliate program");
  const base = `GB${user.name.trim().split(/\s+/)[0].replace(/[^a-z]/gi, "").toUpperCase().slice(0, 8) || "BABA"}`;
  let code = base;
  for (let n = 2; db.affiliateProfiles.some((item) => item.referralCode === code); n += 1) code = `${base}${n}`;
  const profile = { _id: oid(), userId: user._id, referralCode: code, commissionPercent: db.config.affiliateCommissionPercent, status: "active", payoutDetails: null, joinedAt: now() };
  db.affiliateProfiles.push(profile);
  return ok("Welcome to the affiliate program", { _id: profile._id, referralCode: code, commissionPercent: profile.commissionPercent }, { statusCode: 201 });
});

route("GET", "/affiliate/me", { write: true }, ({ db, user }) => {
  const profile = myAffiliate(db, user);
  settleCommissions(db);
  const mine = db.affiliateCommissions.filter((row) => row.affiliateId === profile._id);
  const sum = (status) => mine.filter((row) => row.status === status).reduce((total, row) => total + row.amount, 0);
  return ok("Affiliate dashboard retrieved", {
    _id: profile._id, referralCode: profile.referralCode, commissionPercent: profile.commissionPercent, status: profile.status, joinedAt: profile.joinedAt, attributionWindowDays: db.config.attributionWindowDays,
    totals: { clicks: db.affiliateClicks.filter((row) => row.ref === profile.referralCode).length, conversions: new Set(mine.filter((row) => row.status !== "cancelled").map((row) => row.masterOrderId)).size, pendingEarnings: sum("pending"), approvedEarnings: sum("approved"), paidEarnings: sum("paid") },
    payoutDetails: maskedPayout(profile.payoutDetails),
  });
});

function visitorId() {
  try {
    let value = localStorage.getItem("gadgetbaba-visitor");
    if (!value) {
      value = oid();
      localStorage.setItem("gadgetbaba-visitor", value);
    }
    return value;
  } catch {
    return "anonymous";
  }
}

route("POST", "/affiliate/clicks", { public: true, write: true }, ({ db, body }) => {
  check([[!str(body.ref, 2, 30), "ref", "ref is required"]]);
  const code = String(body.ref).trim().toUpperCase();
  const profile = db.affiliateProfiles.find((item) => item.referralCode === code && item.status === "active");
  if (!profile) return ok("Unknown referral code", { attribution: null, expiresAt: null });
  const visitor = visitorId();
  const day = now().slice(0, 10);
  if (!db.affiliateClicks.some((row) => row.ref === code && row.visitorId === visitor && row.day === day)) {
    db.affiliateClicks.push({ ref: code, visitorId: visitor, productId: isId(body.productId) ? body.productId : null, landingPath: String(body.landingPath || "/").slice(0, 200), day, createdAt: now() });
  }
  const expires = Date.now() + db.config.attributionWindowDays * DAY;
  return ok("Click recorded", { attribution: `attr.${code}.${expires}`, expiresAt: new Date(expires).toISOString() });
});

route("GET", "/affiliate/referrals", { write: true }, ({ db, query, user }) => {
  const profile = myAffiliate(db, user);
  check([[query.status && !["pending", "approved", "paid", "cancelled"].includes(query.status), "status", "status must be pending, approved, paid or cancelled"]]);
  settleCommissions(db);
  const rows = db.affiliateCommissions.filter((row) => row.affiliateId === profile._id && (!query.status || row.status === query.status)).sort(newestFirst)
    .map((row) => ({ _id: row._id, createdAt: row.createdAt, orderNumber: row.orderNumber.replace(/(\d{2})\d+(\d{2})$/, "$1•••$2"), items: row.items, orderAmount: row.orderAmount, amount: row.amount, status: row.status }));
  const { data, meta } = paginate(rows, query, 20);
  return ok("Referrals retrieved", data, { meta });
});

route("GET", "/affiliate/earnings", {}, ({ db, user }) => {
  const profile = myAffiliate(db, user);
  return ok("Payouts retrieved", db.affiliatePayouts.filter((row) => row.affiliateId === profile._id).sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt))));
});

route("PUT", "/affiliate/payout-details", { write: true }, ({ db, body, user }) => {
  const profile = myAffiliate(db, user);
  const ifsc = String(body.ifsc || "").trim().toUpperCase();
  const pan = String(body.pan || "").trim().toUpperCase();
  check([
    [!str(body.accountHolderName, 2), "accountHolderName", "accountHolderName is required"],
    [!body.accountNumber && !body.upiId, "accountNumber", "give a bank account number or a UPI ID"],
    [Boolean(body.accountNumber) && !/^\d{9,18}$/.test(String(body.accountNumber)), "accountNumber", "accountNumber must be 9-18 digits"],
    [Boolean(body.accountNumber) && !IFSC_RE.test(ifsc), "ifsc", "IFSC format is not valid, like HDFC0001234"],
    [Boolean(body.upiId) && !/^[\w.-]{2,}@[a-z]{2,}$/i.test(String(body.upiId)), "upiId", "UPI ID looks like name@bank"],
    [Boolean(pan) && !PAN_RE.test(pan), "pan", "PAN format is not valid, like ABCDE1234F"],
  ]);
  profile.payoutDetails = { accountHolderName: body.accountHolderName.trim(), accountNumber: body.accountNumber || "", ifsc: body.accountNumber ? ifsc : "", upiId: body.upiId || "", pan };
  return ok("Payout details saved", maskedPayout(profile.payoutDetails));
});

// ---- entry point -----------------------------------------------------------

function jsonResponse(statusCode, body) {
  return new Response(JSON.stringify(body), { status: statusCode, headers: { "Content-Type": "application/json" } });
}

export async function mockFetch(method, url, { headers = {}, body } = {}) {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const { pathname, searchParams } = new URL(url, "http://mock.local");
  const path = pathname.replace(/^\/api\/v1/, "").replace(/^\/affiliates\//, "/affiliate/").replace(/^\/users\/profile$/, "/me/profile").replace(/^\/users\/addresses/, "/me/addresses");
  const query = Object.fromEntries(searchParams);
  const db = load();
  try {
    let input = {};
    if (body) {
      try {
        input = JSON.parse(body);
      } catch {
        throw new Fail(400, "Request body must be JSON");
      }
    }
    let params = null;
    const match = routes.find((item) => {
      if (item.method !== method) return false;
      const found = item.pattern.exec(path);
      if (!found) return false;
      params = Object.fromEntries(item.keys.map((key, index) => [key, decodeURIComponent(found[index + 1])]));
      return true;
    });
    if (!match) throw new Fail(404, `Cannot ${method} ${pathname}`);
    let user = null;
    if (match.public) {
      try {
        user = authenticate(db, headers.Authorization, false);
      } catch {
        user = null; // a stale token does not block public pages
      }
    } else user = authenticate(db, headers.Authorization);
    const released = releaseHolds(db);
    const result = match.handler({ db, params, query, body: input || {}, user, headers });
    if (match.write || released) save(db);
    return jsonResponse(result.statusCode, { success: true, statusCode: result.statusCode, message: result.message, data: result.data, ...(result.meta ? { meta: result.meta } : {}) });
  } catch (error) {
    if (!(error instanceof Fail)) {
      console.error(error);
      return jsonResponse(500, { success: false, statusCode: 500, message: error.message || "Mock server error" });
    }
    // Payment failures and price changes are saved before the error is answered.
    if (["PAYMENT_FAILED", "PRICE_CHANGED"].includes(error.code)) save(db);
    return jsonResponse(error.statusCode, {
      success: false, statusCode: error.statusCode, message: error.message,
      ...(error.code ? { code: error.code } : {}), ...(error.errors ? { errors: error.errors } : {}), ...(error.data ? { data: error.data } : {}),
    });
  }
}
