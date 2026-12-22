import { id as seedId, load, oid, save } from "./db";

// In-browser stand-in for the vendor API (vendor-api.json v1.0.0), with the same
// envelope, validation, shop gate and error codes, so the panel can be built and
// tested before the backend is reachable. Any password works; any 6-digit code
// works except 000000, which answers OTP_INVALID so the error can be seen.

const ACCESS_TTL_MS = 15 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{9,14}$/;
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const DOC_TYPES = ["pan_card", "gst_certificate", "cancelled_cheque"];
const PRODUCT_STATUSES = ["draft", "active", "inactive"];
const APPROVALS = ["pending", "approved", "rejected"];
const REVIEW_FIELDS = ["title", "description", "images", "brand", "categoryId", "subCategoryId", "specifications"];
const strongPassword = (value) => typeof value === "string" && value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
const PASSWORD_MESSAGE = "password needs at least 8 characters with an uppercase letter, a lowercase letter and a digit";

class Fail extends Error {
  constructor(statusCode, message, errors, code) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
  }
}

const isId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
const str = (value, min, max = Infinity) => typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
const num = (value, min = -Infinity) => typeof value === "number" && Number.isFinite(value) && value >= min;
const given = (value) => value !== undefined;
const now = () => new Date().toISOString();
const byId = (list, key) => list.find((item) => item._id === key) || null;
const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
const otpOk = (value) => /^\d{6}$/.test(String(value || ""));

function check(rules) {
  const errors = rules.filter(([bad]) => bad).map(([, field, message]) => ({ field, message }));
  if (errors.length) throw new Fail(400, "Validation failed", errors);
}

function paginate(rows, query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const total = rows.length;
  return { data: rows.slice((page - 1) * limit, page * limit), meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

const lastFour = (value) => String(value || "").slice(-4);
const findUser = (db, identifier) => {
  const value = String(identifier || "").trim().toLowerCase();
  const digits = value.replace(/\D/g, "");
  return db.users.find((item) => item.email === value || (digits.length >= 10 && item.phone.replace(/\D/g, "").endsWith(digits.slice(-10)))) || null;
};
const vendorOf = (db, user) => db.vendorProfiles.find((item) => item.userId === user._id) || null;

function sessionUser(db, user) {
  const vendor = vendorOf(db, user);
  return {
    _id: user._id, id: user._id, name: user.name, email: user.email, phone: user.phone, roleType: user.roleType, isActive: user.isActive,
    phoneVerified: user.phoneVerified, emailVerified: user.emailVerified,
    vendor: vendor ? { _id: vendor._id, storeName: vendor.storeName, kycStatus: vendor.kycStatus, kycRemarks: vendor.kycRemarks, isStoreActive: vendor.isStoreActive } : null,
  };
}

function issueTokens(user) {
  return { accessToken: `mockaccess.${user._id}.${Date.now() + ACCESS_TTL_MS}`, refreshToken: `mockrefresh.${user._id}.${oid()}` };
}

function signIn(db, user, message) {
  if (!user.isActive) throw new Fail(403, "This account is blocked", undefined, "ACCOUNT_BLOCKED");
  const tokens = issueTokens(user);
  return ok(message, { ...tokens, tokens, user: sessionUser(db, user) });
}

function authenticate(db, header) {
  const token = /^Bearer (.+)$/.exec(header || "")?.[1];
  if (!token) throw new Fail(401, "Authentication required");
  const [kind, userId, expires] = token.split(".");
  if (kind !== "mockaccess" || !isId(userId)) throw new Fail(401, "Invalid access token");
  if (Date.now() > Number(expires)) throw new Fail(401, "Access token expired");
  const user = byId(db.users, userId);
  if (!user) throw new Fail(401, "User not found");
  if (!user.isActive) throw new Fail(403, "This account is blocked", undefined, "ACCOUNT_BLOCKED");
  return user;
}

// Creating or activating products and changing orders need an approved, active shop.
function shopGate(vendor) {
  if (vendor.kycStatus !== "approved") throw new Fail(403, "Your KYC is not approved yet", undefined, "KYC_NOT_APPROVED");
  if (!vendor.isStoreActive) throw new Fail(403, "Your store is not active", undefined, "STORE_INACTIVE");
}

const ok = (message, data, { statusCode = 200, meta } = {}) => ({ statusCode, message, data, meta });
const routes = [];
function route(method, path, options, handler) {
  const keys = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, key) => (keys.push(key), "([^/]+)"))}$`);
  routes.push({ method, pattern, keys, handler, ...options });
}

// ---- population ----------------------------------------------------------

const categoryRef = (db, key) => {
  const item = byId(db.categories, key);
  return item ? { _id: item._id, name: item.name, slug: item.slug, commissionPercent: item.commissionPercent } : null;
};
const partnerRef = (db, key) => {
  const item = byId(db.deliveryPartners, key);
  return item ? { _id: item._id, name: item.name, code: item.code } : null;
};
const populateProduct = (db, row) => ({ ...row, categoryId: categoryRef(db, row.categoryId), subCategoryId: categoryRef(db, row.subCategoryId) });

function commissionOf(db, order) {
  const product = byId(db.products, order.items[0]?.productId);
  const category = product && (byId(db.categories, product.subCategoryId) || byId(db.categories, product.categoryId));
  const percent = category?.commissionPercent ?? 10;
  const amount = Math.round((order.subTotal * percent) / 100);
  return { percent, amount };
}

function defaultPackage(db, order) {
  const weightGrams = order.items.reduce((sum, item) => sum + (item.weightGrams || 0) * item.quantity, 0);
  const dims = order.items.map((item) => byId(db.products, item.productId)?.dimensionsCm).filter(Boolean);
  const largest = (key) => Math.max(1, ...dims.map((entry) => entry[key] || 0));
  return { weightGrams, lengthCm: largest("length"), widthCm: largest("width"), heightCm: largest("height"), packageCount: 1 };
}

function orderRow(db, order) {
  const { shippingAddress: address } = order;
  return {
    _id: order._id, orderNumber: order.orderNumber, createdAt: order.createdAt, paymentStatus: order.paymentStatus, items: order.items,
    subTotal: order.subTotal, orderStatus: order.orderStatus, shipTo: { fullName: address.fullName, city: address.city, state: address.state, pincode: address.pincode },
    deliveryPartnerId: partnerRef(db, order.deliveryPartnerId), trackingNumber: order.trackingNumber,
  };
}

function orderDetail(db, order) {
  const commission = commissionOf(db, order);
  return {
    ...order, deliveryPartnerId: partnerRef(db, order.deliveryPartnerId), defaultPackage: defaultPackage(db, order),
    commission, netEarning: order.subTotal - commission.amount,
  };
}

function kycView(vendor) {
  const missing = [];
  if (!vendor.gstin) missing.push("gstin");
  if (!vendor.pan) missing.push("pan");
  if (!vendor.bankAccount) missing.push("bankAccount");
  for (const type of DOC_TYPES) if (!vendor.kycDocuments.some((doc) => doc.docType === type)) missing.push(type);
  const editable = ["not_submitted", "rejected", "correction_required"].includes(vendor.kycStatus);
  const bank = vendor.bankAccount;
  return {
    kycStatus: vendor.kycStatus, kycRemarks: vendor.kycRemarks, kycReviewedAt: vendor.kycReviewedAt, gstin: vendor.gstin, pan: vendor.pan,
    bankAccount: bank ? { accountHolderName: bank.accountHolderName, bankName: bank.bankName, ifsc: bank.ifsc, accountNumberLast4: lastFour(bank.accountNumber) } : null,
    kycDocuments: vendor.kycDocuments, kycHistory: vendor.kycHistory, requiredDocTypes: DOC_TYPES, missing, canEdit: editable, canSubmit: editable && missing.length === 0,
  };
}

function profileView(db, user, vendor) {
  const executive = byId(db.users, vendor.onboardedByExecutiveId);
  const bank = vendor.bankAccount;
  return {
    user: { _id: user._id, name: user.name, email: user.email, phone: user.phone, phoneVerified: user.phoneVerified, emailVerified: user.emailVerified },
    vendor: {
      _id: vendor._id, storeName: vendor.storeName, businessName: vendor.businessName, storeLogo: vendor.storeLogo, supportEmail: vendor.supportEmail, supportPhone: vendor.supportPhone,
      businessAddress: vendor.businessAddress, pickupAddress: vendor.pickupAddress, gstin: vendor.gstin, pan: vendor.pan, kycStatus: vendor.kycStatus, isStoreActive: vendor.isStoreActive,
      bankAccount: bank ? { bankName: bank.bankName, accountNumberLast4: lastFour(bank.accountNumber) } : null,
      assignedExecutive: executive ? { _id: executive._id, name: executive.name, email: executive.email, phone: executive.phone } : null,
    },
  };
}

// ---- 1. auth ---------------------------------------------------------------

route("POST", "/auth/login", { public: true }, ({ db, body }) => {
  const identifier = given(body.identifier) ? body.identifier : body.email;
  check([[!str(identifier, 3), "identifier", "email or phone is required"], [!str(body.password, 1), "password", "password is required"]]);
  const user = findUser(db, identifier);
  if (!user) throw new Fail(401, "Invalid credentials");
  return signIn(db, user, "Login successful");
});

route("POST", "/auth/refresh-token", { public: true }, ({ db, body }) => {
  const token = String(body.refreshToken || "");
  const [kind, userId] = token.split(".");
  const user = kind === "mockrefresh" && !db.revokedTokens.includes(token) ? byId(db.users, userId) : null;
  if (!user || !user.isActive) throw new Fail(401, "Invalid refresh token");
  return ok("Token refreshed successfully", issueTokens(user));
});

route("GET", "/auth/me", {}, ({ db, user }) => ok("Current user retrieved", sessionUser(db, user)));

route("POST", "/auth/logout", { write: true }, ({ db, body }) => {
  if (body.refreshToken) db.revokedTokens = [...db.revokedTokens, body.refreshToken].slice(-50);
  return ok("Logged out", null);
});

const otpClock = new Map();
const OTP_PURPOSES = ["register", "login", "reset_password", "password_reset", "change_phone", "verify_phone", "verify_email"];

route("POST", "/auth/otp/send", { public: true }, ({ body }) => {
  const target = body.phone || body.identifier;
  check([
    [!str(target, 3), "phone", "phone or identifier is required"],
    [body.phone && !PHONE_RE.test(String(body.phone)), "phone", "phone must be a valid mobile number"],
    [!OTP_PURPOSES.includes(body.purpose), "purpose", `purpose must be one of ${OTP_PURPOSES.join(", ")}`],
  ]);
  const key = `${target}|${body.purpose}`;
  const last = otpClock.get(key) || 0;
  if (Date.now() - last < 30000) throw new Fail(429, "Wait 30 seconds before asking for another code", undefined, "OTP_RATE_LIMITED");
  otpClock.set(key, Date.now());
  return ok("OTP sent", { expiresIn: 300, resendAfter: 30 });
});

route("POST", "/auth/otp/verify", { public: true, write: true }, ({ db, body }) => {
  const target = body.phone || body.identifier;
  check([[!str(target, 3), "phone", "phone or identifier is required"], [!otpOk(body.otp), "otp", "otp must be 6 digits"], [!OTP_PURPOSES.includes(body.purpose), "purpose", "purpose is not valid"]]);
  if (body.otp === "000000") throw new Fail(400, "That code is not right", undefined, "OTP_INVALID");
  const user = findUser(db, target);
  if (body.purpose === "login") {
    if (!user) throw new Fail(401, "No account uses that number");
    return signIn(db, user, "Login successful");
  }
  if (["reset_password", "password_reset"].includes(body.purpose)) {
    if (!user) throw new Fail(400, "That code is not right", undefined, "OTP_INVALID");
    return ok("Code verified", { resetToken: `mockreset.${user._id}` });
  }
  if (!user) throw new Fail(404, "No account uses that number or email");
  if (body.purpose === "verify_email") user.emailVerified = true;
  else user.phoneVerified = true;
  return ok(body.purpose === "verify_email" ? "Email verified" : "Mobile number verified", sessionUser(db, user));
});

route("POST", "/auth/vendor/register", { public: true, write: true }, ({ db, body }) => {
  check([
    [!str(body.name, 2, 120), "name", "name must be 2-120 characters"],
    [!EMAIL_RE.test(String(body.email || "").trim()), "email", "email must be valid"],
    [!PHONE_RE.test(String(body.phone || "")), "phone", "phone must be a valid mobile number"],
    [!strongPassword(body.password), "password", PASSWORD_MESSAGE],
    [!str(body.storeName, 3, 150), "storeName", "storeName must be 3-150 characters"],
    [given(body.businessName) && body.businessName !== "" && !str(body.businessName, 3, 200), "businessName", "businessName must be 3-200 characters"],
  ]);
  const email = body.email.trim().toLowerCase();
  if (db.users.some((item) => item.email === email)) throw new Fail(409, "That email is already registered");
  if (findUser(db, body.phone)) throw new Fail(409, "That mobile number is already registered");
  const user = { _id: oid(), name: body.name.trim(), email, phone: body.phone, roleType: "vendor", isActive: true, phoneVerified: false, emailVerified: false, createdAt: now() };
  const vendor = {
    _id: oid(), userId: user._id, storeName: body.storeName.trim(), businessName: (body.businessName || body.storeName).trim(), storeLogo: "", supportEmail: "", supportPhone: "",
    businessAddress: null, pickupAddress: null, gstin: "", pan: "", bankAccount: null, kycStatus: "not_submitted", kycRemarks: "", kycReviewedAt: null,
    kycDocuments: [], kycHistory: [], isStoreActive: false, onboardedByExecutiveId: null, createdAt: now(),
  };
  db.users.push(user);
  db.vendorProfiles.push(vendor);
  const tokens = issueTokens(user);
  return ok("Vendor account created", { userId: user._id, vendorId: vendor._id, otpSentTo: `+91******${user.phone.slice(-4)}`, ...tokens, tokens, user: sessionUser(db, user) }, { statusCode: 201 });
});

route("POST", "/auth/forgot-password", { public: true }, ({ body }) => {
  check([[!str(body.identifier, 3), "identifier", "identifier is required, email or phone"]]);
  return ok("If that account exists, we have sent a code.", null);
});

route("POST", "/auth/reset-password", { public: true }, ({ db, body }) => {
  check([[!strongPassword(body.newPassword), "newPassword", PASSWORD_MESSAGE]]);
  let user = null;
  if (body.resetToken) {
    const [kind, userId] = String(body.resetToken).split(".");
    user = kind === "mockreset" ? byId(db.users, userId) : null;
  } else {
    check([[!str(body.identifier, 3), "identifier", "identifier or resetToken is required"], [!otpOk(body.otp), "otp", "otp must be 6 digits"]]);
    if (body.otp === "000000") throw new Fail(400, "That code is not right", undefined, "OTP_INVALID");
    user = findUser(db, body.identifier);
  }
  if (!user) throw new Fail(400, "This reset code is invalid or has expired", undefined, "OTP_INVALID");
  return ok("Password updated. Log in with the new password.", null);
});

route("PATCH", "/auth/change-password", {}, ({ body }) => {
  check([[!str(body.currentPassword, 1), "currentPassword", "currentPassword is required"], [!strongPassword(body.newPassword), "newPassword", PASSWORD_MESSAGE]]);
  if (body.currentPassword === body.newPassword) throw new Fail(400, "Choose a password you have not used just now");
  return ok("Password changed", null);
});

route("POST", "/auth/email/send-verification", {}, ({ user }) => {
  if (user.emailVerified) throw new Fail(409, "Your email is already verified");
  return ok(`We sent a verification link to ${user.email}`, { demoToken: `mockverify.${user._id}` });
});

route("POST", "/auth/email/verify", { public: true, write: true }, ({ db, body }) => {
  const [kind, userId] = String(body.token || "").split(".");
  const user = kind === "mockverify" ? byId(db.users, userId) : null;
  if (!user) throw new Fail(400, "This link is invalid or has expired");
  user.emailVerified = true;
  return ok("Email verified", null);
});

// ---- 2. profile, uploads, KYC ---------------------------------------------

route("GET", "/vendor/profile", { vendor: true }, ({ db, user, vendor }) => ok("Profile retrieved", profileView(db, user, vendor)));

function checkAddress(value, field, withContact) {
  if (!given(value) || value === null) return [];
  return [
    [typeof value !== "object", field, `${field} must be an object`],
    [withContact && !str(value?.contactName, 2), `${field}.contactName`, "contactName is required"],
    [withContact && !PHONE_RE.test(String(value?.phone || "")), `${field}.phone`, "phone must be a valid mobile number"],
    [!str(value?.line1, 3), `${field}.line1`, "line1 is required"],
    [!str(value?.city, 2), `${field}.city`, "city is required"],
    [!str(value?.state, 2), `${field}.state`, "state is required"],
    [!/^\d{6}$/.test(String(value?.pincode || "")), `${field}.pincode`, "pincode must be 6 digits"],
  ];
}

route("PUT", "/vendor/profile", { vendor: true, write: true }, ({ db, body, user, vendor }) => {
  check([
    [given(body.name) && !str(body.name, 2, 120), "name", "name must be 2-120 characters"],
    [given(body.storeName) && !str(body.storeName, 3, 150), "storeName", "storeName must be 3-150 characters"],
    [given(body.businessName) && !str(body.businessName, 3, 200), "businessName", "businessName must be 3-200 characters"],
    [given(body.supportEmail) && body.supportEmail !== "" && !EMAIL_RE.test(body.supportEmail), "supportEmail", "supportEmail must be valid"],
    [given(body.supportPhone) && body.supportPhone !== "" && !PHONE_RE.test(body.supportPhone), "supportPhone", "supportPhone must be a valid phone"],
    ...checkAddress(body.businessAddress, "businessAddress", false),
    ...checkAddress(body.pickupAddress, "pickupAddress", true),
  ]);
  if (given(body.businessName) && body.businessName.trim() !== vendor.businessName && vendor.kycStatus === "approved") {
    throw new Fail(409, "Business name is locked after KYC approval. Ask GadgetBaba to change it.");
  }
  if (given(body.name)) user.name = body.name.trim();
  for (const key of ["storeName", "businessName", "supportEmail", "supportPhone", "storeLogo"]) if (given(body[key])) vendor[key] = String(body[key]).trim();
  if (given(body.businessAddress)) vendor.businessAddress = body.businessAddress;
  if (given(body.pickupAddress)) vendor.pickupAddress = body.pickupAddress;
  return ok("Profile updated", profileView(db, user, vendor));
});

route("POST", "/uploads/presign", {}, ({ body, user }) => {
  const images = ["image/jpeg", "image/png", "image/webp"];
  const allowed = body.purpose === "kyc_document" ? ["application/pdf", "image/jpeg", "image/png"] : images;
  const max = body.purpose === "kyc_document" ? 10 : 5;
  check([
    [!["kyc_document", "product_image", "store_logo"].includes(body.purpose), "purpose", "purpose must be kyc_document, product_image or store_logo"],
    [!str(body.fileName, 1), "fileName", "fileName is required"],
    [!allowed.includes(body.contentType), "contentType", `contentType must be one of ${allowed.join(", ")}`],
    [given(body.sizeBytes) && !(num(body.sizeBytes, 1) && body.sizeBytes <= max * 1024 * 1024), "sizeBytes", `files must be under ${max} MB`],
  ]);
  const s3Key = `${body.purpose}/${user._id}/${oid()}-${body.fileName.replace(/[^\w.-]/g, "_")}`;
  return ok("Upload URL created", { uploadUrl: `mock://upload/${s3Key}`, s3Key, url: "", expiresIn: 300 });
});

route("GET", "/vendor/kyc", { vendor: true }, ({ vendor }) => ok("KYC retrieved", kycView(vendor)));

function requireEditableKyc(vendor) {
  if (!["not_submitted", "rejected", "correction_required"].includes(vendor.kycStatus)) throw new Fail(409, `KYC is ${vendor.kycStatus} and cannot be changed now`);
}

route("PUT", "/vendor/kyc", { vendor: true, write: true }, ({ body, vendor }) => {
  requireEditableKyc(vendor);
  const gstin = given(body.gstin) ? String(body.gstin).trim().toUpperCase() : vendor.gstin;
  const pan = given(body.pan) ? String(body.pan).trim().toUpperCase() : vendor.pan;
  const bank = body.bankAccount;
  check([
    [given(body.gstin) && gstin !== "" && !GSTIN_RE.test(gstin), "gstin", "GSTIN format is not valid, like 07ABCDE1234F1Z5"],
    [given(body.pan) && !PAN_RE.test(pan), "pan", "PAN format is not valid, like ABCDE1234F"],
    [gstin && pan && GSTIN_RE.test(gstin) && PAN_RE.test(pan) && gstin.slice(2, 12) !== pan, "pan", "PAN must match characters 3-12 of the GSTIN"],
    [given(bank) && !str(bank?.accountHolderName, 2), "bankAccount.accountHolderName", "accountHolderName is required"],
    [given(bank) && !/^\d{9,18}$/.test(String(bank?.accountNumber || "")), "bankAccount.accountNumber", "accountNumber must be 9-18 digits"],
    [given(bank) && !IFSC_RE.test(String(bank?.ifsc || "").toUpperCase()), "bankAccount.ifsc", "IFSC format is not valid, like HDFC0001234"],
    [given(bank) && !str(bank?.bankName, 2), "bankAccount.bankName", "bankName is required"],
  ]);
  vendor.gstin = gstin;
  vendor.pan = pan;
  if (given(bank)) vendor.bankAccount = { accountHolderName: bank.accountHolderName.trim(), accountNumber: bank.accountNumber, ifsc: bank.ifsc.toUpperCase(), bankName: bank.bankName.trim() };
  return ok("KYC details saved", kycView(vendor));
});

route("POST", "/vendor/kyc/documents", { vendor: true, write: true }, ({ body, vendor }) => {
  requireEditableKyc(vendor);
  check([[!DOC_TYPES.includes(body.docType), "docType", `docType must be one of ${DOC_TYPES.join(", ")}`], [!str(body.s3Key, 3), "s3Key", "s3Key is required"]]);
  const doc = { _id: oid(), docType: body.docType, s3Key: body.s3Key, url: body.url || "", fileName: body.fileName || body.s3Key.split("/").pop(), createdAt: now() };
  vendor.kycDocuments = [...vendor.kycDocuments.filter((item) => item.docType !== body.docType), doc];
  return ok("Document attached", kycView(vendor), { statusCode: 201 });
});

route("DELETE", "/vendor/kyc/documents/:documentId", { vendor: true, write: true }, ({ params, vendor }) => {
  requireEditableKyc(vendor);
  if (!vendor.kycDocuments.some((doc) => doc._id === params.documentId)) throw new Fail(404, "Document not found");
  vendor.kycDocuments = vendor.kycDocuments.filter((doc) => doc._id !== params.documentId);
  return ok("Document removed", kycView(vendor));
});

route("POST", "/vendor/kyc/submit", { vendor: true, write: true }, ({ vendor }) => {
  if (["pending", "approved"].includes(vendor.kycStatus)) throw new Fail(409, `KYC is already ${vendor.kycStatus}`);
  const view = kycView(vendor);
  if (view.missing.length) throw new Fail(400, "KYC is incomplete", view.missing.map((field) => ({ field, message: `${field.replace(/_/g, " ")} is missing` })));
  vendor.kycStatus = "pending";
  vendor.kycHistory = [...vendor.kycHistory, { status: "pending", remarks: "Submitted for review", by: "vendor", timestamp: now() }];
  return ok("KYC submitted for review", kycView(vendor));
});

// ---- 3. categories and products ---------------------------------------------

route("GET", "/categories", { public: true }, ({ db }) => {
  const active = db.categories.filter((item) => item.isActive);
  const tree = active.filter((item) => !item.parentId).map((root) => ({
    _id: root._id, name: root.name, slug: root.slug, commissionPercent: root.commissionPercent,
    children: active.filter((child) => child.parentId === root._id).map(({ _id, name, slug, commissionPercent }) => ({ _id, name, slug, commissionPercent })),
  }));
  return ok("Categories retrieved", tree);
});

route("POST", "/vendor/category-requests", { vendor: true, write: true }, ({ db, body, vendor }) => {
  shopGate(vendor);
  check([
    [!str(body.name, 2, 100), "name", "name must be 2-100 characters"],
    [given(body.parentId) && body.parentId !== null && !byId(db.categories, body.parentId), "parentId", "parentId must be an existing category"],
    [!str(body.reason, 10, 500), "reason", "reason must be 10-500 characters"],
  ]);
  const row = { _id: oid(), vendorId: vendor._id, name: body.name.trim(), parentId: body.parentId || null, reason: body.reason.trim(), status: "pending", remarks: "", createdAt: now() };
  db.categoryRequests.push(row);
  return ok("Category request sent", { ...row, parentId: categoryRef(db, row.parentId) }, { statusCode: 201 });
});

route("GET", "/vendor/category-requests", { vendor: true }, ({ db, query, vendor }) => {
  const rows = db.categoryRequests.filter((row) => row.vendorId === vendor._id).sort(newestFirst).map((row) => ({ ...row, parentId: categoryRef(db, row.parentId) }));
  const { data, meta } = paginate(rows, query);
  return ok("Category requests retrieved", data, { meta });
});

const myProduct = (db, vendor, productId) => {
  const product = db.products.find((item) => item._id === productId && item.vendorId === vendor._id && !item.isDeleted);
  if (!product) throw new Fail(404, "Product not found");
  return product;
};

route("GET", "/vendor/products", { vendor: true }, ({ db, query, vendor }) => {
  const search = String(query.search || "").trim().toLowerCase();
  check([
    [query.status && !PRODUCT_STATUSES.includes(query.status), "status", "status is not valid"],
    [query.approvalStatus && !APPROVALS.includes(query.approvalStatus), "approvalStatus", "approvalStatus is not valid"],
    [query.stock && !["low", "out"].includes(query.stock), "stock", "stock must be low or out"],
  ]);
  const rows = db.products
    .filter((item) => item.vendorId === vendor._id && !item.isDeleted)
    .filter((item) => !search || `${item.title} ${item.sku}`.toLowerCase().includes(search))
    .filter((item) => !query.status || item.status === query.status)
    .filter((item) => !query.approvalStatus || item.approvalStatus === query.approvalStatus)
    .filter((item) => !query.categoryId || item.categoryId === query.categoryId || item.subCategoryId === query.categoryId)
    .filter((item) => (query.stock === "out" ? item.stock === 0 : query.stock === "low" ? item.stock > 0 && item.stock <= item.lowStockThreshold : true))
    .sort(newestFirst)
    .map((item) => populateProduct(db, item));
  const { data, meta } = paginate(rows, query);
  return ok("Products retrieved", data, { meta });
});

route("GET", "/vendor/products/:productId", { vendor: true }, ({ db, params, vendor }) => ok("Product retrieved", populateProduct(db, myProduct(db, vendor, params.productId))));

function productRules(db, body, vendor, creating, current = {}) {
  const field = (key) => (given(body[key]) ? body[key] : current[key]);
  const need = (key) => creating || given(body[key]);
  const category = byId(db.categories, field("categoryId"));
  const sub = field("subCategoryId") ? byId(db.categories, field("subCategoryId")) : null;
  const dims = field("dimensionsCm");
  return [
    [need("title") && !str(body.title, 3, 300), "title", "title must be 3-300 characters"],
    [need("sku") && !str(body.sku, 2, 50), "sku", "sku must be 2-50 characters"],
    [need("brand") && !str(body.brand, 1, 100), "brand", "brand is required"],
    [need("description") && !str(body.description, 10), "description", "description needs at least 10 characters"],
    [need("categoryId") && (!category || !category.isActive || category.parentId), "categoryId", "categoryId must be an active top-level category"],
    [field("subCategoryId") && (!sub || sub.parentId !== field("categoryId")), "subCategoryId", "subCategoryId must be a child of categoryId"],
    [need("sellingPrice") && !num(body.sellingPrice, 0.01), "sellingPrice", "sellingPrice must be more than 0"],
    [need("mrp") && !num(body.mrp, 0), "mrp", "mrp is required"],
    [num(field("mrp"), 0) && num(field("sellingPrice"), 0) && field("mrp") < field("sellingPrice"), "mrp", "mrp cannot be less than sellingPrice"],
    [need("stock") && !(Number.isInteger(body.stock) && body.stock >= 0), "stock", "stock must be a whole number, 0 or more"],
    [given(body.lowStockThreshold) && !(Number.isInteger(body.lowStockThreshold) && body.lowStockThreshold >= 0), "lowStockThreshold", "lowStockThreshold must be a whole number"],
    [need("weightGrams") && !num(body.weightGrams, 0.01), "weightGrams", "weightGrams must be more than 0"],
    [need("dimensionsCm") && !(dims && num(dims.length, 0.01) && num(dims.width, 0.01) && num(dims.height, 0.01)), "dimensionsCm", "length, width and height must each be more than 0"],
    [given(body.specifications) && !(Array.isArray(body.specifications) && body.specifications.every((row) => str(row?.key, 1) && str(row?.value, 1))), "specifications", "each specification needs a key and a value"],
    [need("images") && !(Array.isArray(body.images) && body.images.length >= 1 && body.images.length <= 8), "images", "add 1 to 8 images"],
  ];
}

function rejectDuplicateSku(db, body, vendor, current = {}) {
  if (!str(body.sku, 2)) return;
  const taken = db.products.some((item) => item.vendorId === vendor._id && !item.isDeleted && item._id !== current._id && item.sku.toLowerCase() === body.sku.trim().toLowerCase());
  if (taken) throw new Fail(409, "You already use this SKU on another product", [{ field: "sku", message: "sku is already used" }]);
}

const PRODUCT_FIELDS = ["title", "sku", "brand", "description", "categoryId", "subCategoryId", "sellingPrice", "mrp", "stock", "lowStockThreshold", "weightGrams", "dimensionsCm", "specifications", "images"];
const clean = (key, value) => (typeof value === "string" && key !== "subCategoryId" ? value.trim() : value);

route("POST", "/vendor/products", { vendor: true, write: true }, ({ db, body, vendor }) => {
  shopGate(vendor);
  check(productRules(db, body, vendor, true));
  rejectDuplicateSku(db, body, vendor);
  const product = {
    _id: oid(), vendorId: vendor._id, lowStockThreshold: 5, specifications: [], subCategoryId: null, rejectionReason: "", statusReason: "", statusChangedBy: null, changedFields: [],
    isDeleted: false, status: "draft", approvalStatus: "pending", createdAt: now(), updatedAt: now(),
  };
  for (const key of PRODUCT_FIELDS) if (given(body[key])) product[key] = clean(key, body[key]);
  db.products.push(product);
  return ok("Product sent for approval", populateProduct(db, product), { statusCode: 201 });
});

route("PUT", "/vendor/products/:productId", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  const product = myProduct(db, vendor, params.productId);
  check(productRules(db, body, vendor, false, product));
  rejectDuplicateSku(db, body, vendor, product);
  const changed = REVIEW_FIELDS.filter((key) => given(body[key]) && JSON.stringify(clean(key, body[key]) ?? null) !== JSON.stringify(product[key] ?? null));
  for (const key of PRODUCT_FIELDS) if (given(body[key])) product[key] = clean(key, body[key]);
  product.updatedAt = now();
  let message = "Product updated";
  if (product.approvalStatus === "rejected" || (product.approvalStatus === "approved" && changed.length)) {
    product.approvalStatus = "pending";
    product.rejectionReason = "";
    product.changedFields = changed;
    if (product.status === "active") product.status = "draft";
    message = "Saved and sent for approval again";
  }
  return ok(message, populateProduct(db, product));
});

route("PATCH", "/vendor/products/:productId/status", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  check([[!["active", "inactive"].includes(body.status), "status", "status must be active or inactive"]]);
  const product = myProduct(db, vendor, params.productId);
  if (product.statusChangedBy === "admin" && product.status === "inactive") throw new Fail(403, "GadgetBaba took this product down. Contact them to bring it back.", undefined, "TAKEN_DOWN_BY_ADMIN");
  if (body.status === "active" && product.approvalStatus !== "approved") throw new Fail(400, "Only approved products can go live");
  product.status = body.status;
  product.statusChangedBy = "vendor";
  return ok(body.status === "active" ? "Product is live" : "Product hidden from buyers", populateProduct(db, product));
});

route("PATCH", "/vendor/products/:productId/stock", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  check([[!(Number.isInteger(body.stock) && body.stock >= 0), "stock", "stock must be a whole number, 0 or more"]]);
  const product = myProduct(db, vendor, params.productId);
  product.stock = body.stock;
  return ok("Stock updated", populateProduct(db, product));
});

route("DELETE", "/vendor/products/:productId", { vendor: true, write: true }, ({ db, params, vendor }) => {
  const product = myProduct(db, vendor, params.productId);
  const open = db.subOrders.some((order) => order.vendorId === vendor._id && !["delivered", "cancelled", "returned"].includes(order.orderStatus) && order.items.some((item) => item.productId === product._id));
  if (open) throw new Fail(409, "This product is in an order that is still open");
  product.isDeleted = true;
  return ok("Product deleted", null);
});

// ---- 4. orders, shipping, dashboard -----------------------------------------

const myOrder = (db, vendor, subOrderId) => {
  const order = db.subOrders.find((item) => item._id === subOrderId && item.vendorId === vendor._id);
  if (!order) throw new Fail(404, "Order not found");
  return order;
};
const pushHistory = (order, status, note, role = "vendor") => order.statusHistory.push({ status, note: note || "", role, timestamp: now() });

route("GET", "/vendor/orders", { vendor: true }, ({ db, query, vendor }) => {
  const statuses = String(query.orderStatus || "").split(",").map((item) => item.trim()).filter(Boolean);
  const search = String(query.search || "").trim().toLowerCase();
  const start = query.startDate ? new Date(query.startDate) : null;
  const end = query.endDate ? new Date(`${query.endDate}T23:59:59.999Z`) : null;
  const rows = db.subOrders
    .filter((order) => order.vendorId === vendor._id && order.paymentStatus === "paid")
    .filter((order) => !statuses.length || statuses.includes(order.orderStatus))
    .filter((order) => !search || order.orderNumber.toLowerCase().includes(search))
    .filter((order) => (!start || new Date(order.createdAt) >= start) && (!end || new Date(order.createdAt) <= end))
    .sort(newestFirst)
    .map((order) => orderRow(db, order));
  const { data, meta } = paginate(rows, query);
  return ok("Orders retrieved", data, { meta });
});

route("GET", "/vendor/orders/:subOrderId", { vendor: true }, ({ db, params, vendor }) => ok("Order retrieved", orderDetail(db, myOrder(db, vendor, params.subOrderId))));

route("PATCH", "/vendor/orders/:subOrderId/status", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  check([
    [!["processing", "ready_for_dispatch", "dispatched"].includes(body.status), "status", "status must be processing, ready_for_dispatch or dispatched"],
    [given(body.note) && String(body.note).length > 300, "note", "note can be at most 300 characters"],
  ]);
  const order = myOrder(db, vendor, params.subOrderId);
  const from = { processing: "received", ready_for_dispatch: "processing", dispatched: "partner_assigned" }[body.status];
  if (order.orderStatus !== from) throw new Fail(409, `A ${order.orderStatus.replace(/_/g, " ")} order cannot move to ${body.status.replace(/_/g, " ")}`);
  if (body.status === "ready_for_dispatch") {
    if (!order.package) throw new Fail(400, "Save the package weight and size first", [{ field: "package", message: "package is missing" }]);
    if (!vendor.pickupAddress) throw new Fail(400, "Add a pickup address in your profile first", [{ field: "pickupAddress", message: "pickupAddress is missing" }]);
  }
  order.orderStatus = body.status;
  pushHistory(order, body.status, body.note);
  return ok("Order status updated", orderDetail(db, order));
});

route("PUT", "/vendor/orders/:subOrderId/package", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  check([
    [!num(body.weightGrams, 1), "weightGrams", "weightGrams must be more than 0"],
    [!num(body.lengthCm, 0.1), "lengthCm", "lengthCm must be more than 0"],
    [!num(body.widthCm, 0.1), "widthCm", "widthCm must be more than 0"],
    [!num(body.heightCm, 0.1), "heightCm", "heightCm must be more than 0"],
    [given(body.packageCount) && !(Number.isInteger(body.packageCount) && body.packageCount >= 1), "packageCount", "packageCount must be 1 or more"],
  ]);
  const order = myOrder(db, vendor, params.subOrderId);
  if (["dispatched", "in_transit", "delivered", "cancelled", "return_requested", "returned"].includes(order.orderStatus)) throw new Fail(409, "The package cannot change after dispatch");
  order.package = { weightGrams: body.weightGrams, lengthCm: body.lengthCm, widthCm: body.widthCm, heightCm: body.heightCm, packageCount: body.packageCount || 1 };
  return ok("Package saved", orderDetail(db, order));
});

route("PATCH", "/vendor/orders/:subOrderId/cancel", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  check([[!str(body.reason, 3), "reason", "reason needs at least 3 characters"]]);
  const order = myOrder(db, vendor, params.subOrderId);
  if (!["received", "processing", "ready_for_dispatch"].includes(order.orderStatus)) throw new Fail(409, "Orders can be cancelled only before a delivery partner is assigned");
  for (const item of order.items) {
    const product = byId(db.products, item.productId);
    if (product) product.stock += item.quantity;
  }
  order.orderStatus = "cancelled";
  order.cancellationReason = body.reason.trim();
  pushHistory(order, "cancelled", body.reason.trim());
  return ok("Order cancelled. The customer will be refunded.", orderDetail(db, order));
});

route("GET", "/vendor/delivery-partners", { vendor: true }, ({ db }) =>
  ok("Delivery partners retrieved", db.deliveryPartners.filter((item) => item.isActive).map(({ _id, name, code }) => ({ _id, name, code }))));

route("POST", "/vendor/orders/:subOrderId/shipment", { vendor: true, write: true }, ({ db, params, body, vendor }) => {
  shopGate(vendor);
  const partner = byId(db.deliveryPartners, body.deliveryPartnerId);
  check([[!partner || !partner.isActive, "deliveryPartnerId", "choose an active delivery partner"], [!str(body.trackingNumber, 2), "trackingNumber", "trackingNumber needs at least 2 characters"]]);
  const order = myOrder(db, vendor, params.subOrderId);
  if (!["ready_for_dispatch", "partner_assigned"].includes(order.orderStatus)) throw new Fail(409, "Mark the order ready for dispatch first");
  order.deliveryPartnerId = partner._id;
  order.trackingNumber = body.trackingNumber.trim().toUpperCase();
  order.trackingUrl = partner.trackingUrlTemplate.replace("{{trackingNumber}}", order.trackingNumber);
  if (order.orderStatus !== "partner_assigned") {
    order.orderStatus = "partner_assigned";
    pushHistory(order, "partner_assigned", `${partner.name} · ${order.trackingNumber}`);
  }
  return ok("Delivery partner attached", orderDetail(db, order));
});

route("GET", "/vendor/dashboard", { vendor: true }, ({ db, vendor }) => {
  const products = db.products.filter((item) => item.vendorId === vendor._id && !item.isDeleted);
  const orders = db.subOrders.filter((item) => item.vendorId === vendor._id && item.paymentStatus === "paid");
  const count = (statuses) => orders.filter((item) => statuses.includes(item.orderStatus)).length;
  const delivered = orders.filter((item) => item.orderStatus === "delivered");
  const grossSales = delivered.reduce((sum, item) => sum + item.subTotal, 0);
  const platformCommission = delivered.reduce((sum, item) => sum + commissionOf(db, item).amount, 0);
  const refunds = orders.filter((item) => ["cancelled", "returned"].includes(item.orderStatus)).reduce((sum, item) => sum + item.subTotal, 0);
  const month = new Date().toISOString().slice(0, 7);
  const executive = byId(db.users, vendor.onboardedByExecutiveId);
  return ok("Dashboard retrieved", {
    products: {
      total: products.length,
      active: products.filter((item) => item.status === "active").length,
      inactive: products.filter((item) => item.status === "inactive").length,
      draft: products.filter((item) => item.status === "draft").length,
      pendingApproval: products.filter((item) => item.approvalStatus === "pending").length,
      rejected: products.filter((item) => item.approvalStatus === "rejected").length,
      outOfStock: products.filter((item) => item.stock === 0).length,
      lowStock: products.filter((item) => item.stock > 0 && item.stock <= item.lowStockThreshold).length,
    },
    orders: {
      total: orders.length,
      pending: count(["received", "processing", "ready_for_dispatch"]),
      dispatched: count(["partner_assigned", "dispatched", "in_transit"]),
      completed: count(["delivered"]),
      cancelled: count(["cancelled"]),
      returned: count(["return_requested", "returned"]),
    },
    sales: { grossSales, platformCommission, refunds, netEarnings: grossSales - platformCommission, thisMonthGross: delivered.filter((item) => item.createdAt.startsWith(month)).reduce((sum, item) => sum + item.subTotal, 0) },
    account: { kycStatus: vendor.kycStatus, kycRemarks: vendor.kycRemarks, isStoreActive: vendor.isStoreActive, assignedExecutive: executive ? { name: executive.name, email: executive.email } : null },
    recentOrders: [...orders].sort(newestFirst).slice(0, 5).map((item) => orderRow(db, item)),
  });
});

route("GET", "/vendor/reports/sales", { vendor: true }, ({ db, query, vendor }) => {
  const groupBy = query.groupBy || "month";
  check([[!["day", "month", "product"].includes(groupBy), "groupBy", "groupBy must be day, month or product"]]);
  const start = query.startDate ? new Date(query.startDate) : null;
  const end = query.endDate ? new Date(`${query.endDate}T23:59:59.999Z`) : null;
  const rows = new Map();
  for (const order of db.subOrders.filter((item) => item.vendorId === vendor._id && item.paymentStatus === "paid")) {
    const when = new Date(order.createdAt);
    if ((start && when < start) || (end && when > end)) continue;
    const delivered = order.orderStatus === "delivered";
    const refunded = ["cancelled", "returned"].includes(order.orderStatus);
    if (!delivered && !refunded) continue;
    const { percent } = commissionOf(db, order);
    const keys = groupBy === "product" ? order.items.map((item) => [item.productId, item.title, item]) : [[groupBy === "day" ? order.createdAt.slice(0, 10) : order.createdAt.slice(0, 7), undefined, null]];
    for (const [key, name, item] of keys) {
      const row = rows.get(key) || { _id: key, ...(name ? { name } : {}), orders: 0, units: 0, grossSales: 0, platformCommission: 0, refunds: 0, netEarnings: 0 };
      const amount = item ? item.totalPrice : order.subTotal;
      const units = item ? item.quantity : order.items.reduce((sum, entry) => sum + entry.quantity, 0);
      if (delivered) {
        row.orders += 1;
        row.units += units;
        row.grossSales += amount;
        row.platformCommission += Math.round((amount * percent) / 100);
      } else row.refunds += amount;
      row.netEarnings = row.grossSales - row.platformCommission;
      rows.set(key, row);
    }
  }
  return ok("Sales report retrieved", [...rows.values()].sort((a, b) => String(b._id).localeCompare(String(a._id))));
});

// Demo only, never on the real API: plays the next courier scan.
route("POST", "/__demo/courier-scan/:subOrderId", { vendor: true, write: true }, ({ db, params, vendor }) => {
  const order = myOrder(db, vendor, params.subOrderId);
  const steps = { dispatched: ["in_transit", "Arrived at the courier hub"], in_transit: ["delivered", "Delivered to the customer"] };
  const step = steps[order.orderStatus];
  if (!step) throw new Fail(409, "Nothing to scan for this order");
  order.orderStatus = step[0];
  pushHistory(order, step[0], step[1], "logistics");
  return ok("Courier scan added", orderDetail(db, order));
});

// ---- entry point -----------------------------------------------------------

function jsonResponse(statusCode, body) {
  return new Response(JSON.stringify(body), { status: statusCode, headers: { "Content-Type": "application/json" } });
}

export async function mockFetch(method, url, { headers = {}, body } = {}) {
  await new Promise((resolve) => setTimeout(resolve, 120));
  const { pathname, searchParams } = new URL(url, "http://mock.local");
  const path = pathname.replace(/^\/api\/v1/, "").replace(/^\/vendors\//, "/vendor/");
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
    const user = match.public ? null : authenticate(db, headers.Authorization);
    let vendor = null;
    if (match.vendor) {
      if (user.roleType !== "vendor") throw new Fail(403, "Vendor access only");
      vendor = vendorOf(db, user);
      if (!vendor) throw new Fail(404, "Vendor profile not found");
    }
    const result = match.handler({ db, params, query, body: input || {}, user, vendor });
    if (match.write) save(db);
    return jsonResponse(result.statusCode, { success: true, statusCode: result.statusCode, message: result.message, data: result.data, ...(result.meta ? { meta: result.meta } : {}) });
  } catch (error) {
    if (!(error instanceof Fail)) {
      console.error(error);
      return jsonResponse(500, { success: false, statusCode: 500, message: error.message || "Mock server error" });
    }
    return jsonResponse(error.statusCode, {
      success: false, statusCode: error.statusCode, message: error.message,
      ...(error.code ? { code: error.code } : {}), ...(error.errors ? { errors: error.errors } : {}),
    });
  }
}

export const demoIds = { vendor: seedId(301) };
