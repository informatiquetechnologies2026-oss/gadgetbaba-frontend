import { load, oid, save } from "./db";
import { normalizePermissions } from "../../permissions";

// In-browser stand-in for the backend. It answers the endpoints in
// admin-panel-api.json (v1.1.0) with the same envelope, validation rules,
// permission checks and status codes, so the UI can be built and tested
// before the real API is reachable. Any password logs in.

const ACCESS_TTL_MS = 15 * 60 * 1000;
const ADMIN_TYPES = ["super_admin", "sub_admin"];
const ROLE_TYPES = ["customer", "vendor", "affiliate", "super_admin", "sub_admin"];
const KYC_STATUSES = ["not_submitted", "pending", "approved", "rejected", "correction_required"];
const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
const GATEWAYS = ["razorpay", "phonepe"];
const COMMISSION_STATUSES = ["pending", "approved", "paid", "cancelled"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{9,14}$/;
const strongPassword = (value) => typeof value === "string" && value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
const PASSWORD_MESSAGE = "password needs at least 8 characters with an uppercase letter, a lowercase letter and a digit";

class Fail extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

const isId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
const str = (value, min, max = Infinity) => typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
const num = (value, min = -Infinity, max = Infinity) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const given = (value) => value !== undefined;
const now = () => new Date().toISOString();
const byId = (list, id) => list.find((item) => item._id === id) || null;
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function check(rules) {
  const errors = rules.filter(([bad]) => bad).map(([, field, message]) => ({ field, message }));
  if (errors.length) throw new Fail(400, "Validation failed", errors);
}

function requireId(value, field) {
  check([[!isId(value), field, `${field} must be a valid 24-character ObjectId`]]);
}

function boolQuery(query, key) {
  if (!given(query[key]) || query[key] === "") return undefined;
  check([[!["true", "false"].includes(query[key]), key, `${key} must be 'true' or 'false'`]]);
  return query[key] === "true";
}

function enumQuery(query, key, options) {
  if (!given(query[key]) || query[key] === "") return undefined;
  check([[!options.includes(query[key]), key, `${key} must be one of ${options.join(", ")}`]]);
  return query[key];
}

function paginate(rows, query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const total = rows.length;
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

function searchMatch(fields, search) {
  if (!search) return () => true;
  const pattern = new RegExp(escapeRegex(search.trim()), "i");
  return (row) => fields.some((field) => pattern.test(String(field(row) ?? "")));
}

// ---- population helpers -------------------------------------------------

function userRef(db, id) {
  const user = byId(db.users, id);
  return user ? { _id: user._id, name: user.name, email: user.email, phone: user.phone, roleType: user.roleType, isActive: user.isActive } : null;
}

function vendorRef(db, id) {
  const vendor = byId(db.vendorProfiles, id);
  return vendor ? { _id: vendor._id, storeName: vendor.storeName, businessName: vendor.businessName } : null;
}

function categoryRef(db, id) {
  const category = byId(db.categories, id);
  return category ? { _id: category._id, name: category.name, slug: category.slug } : null;
}

function partnerRef(db, id) {
  const partner = byId(db.deliveryPartners, id);
  return partner ? { _id: partner._id, name: partner.name, code: partner.code } : null;
}

const populateVendor = (db, vendor) => ({ ...vendor, userId: userRef(db, vendor.userId), onboardedByExecutiveId: userRef(db, vendor.onboardedByExecutiveId) });

const populateSubOrder = (db, item) => ({ ...item, vendorId: vendorRef(db, item.vendorId), deliveryPartnerId: partnerRef(db, item.deliveryPartnerId) });

const populateOrder = (db, order) => ({
  ...order,
  customerId: userRef(db, order.customerId),
  subOrders: order.subOrders.map((item) => populateSubOrder(db, item)),
});

const populateProduct = (db, row) => ({ ...row, vendorId: vendorRef(db, row.vendorId), categoryId: categoryRef(db, row.categoryId), subCategoryId: categoryRef(db, row.subCategoryId) });

function populateAffiliate(db, profile) {
  return { ...profile, userId: userRef(db, profile.userId), clicks: profile.totalClicks, orders: profile.totalConversions };
}

function pushHistory(item, status, note, actor) {
  item.statusHistory.push({ status, note: note || "", updatedBy: actor._id, timestamp: now() });
}

function populateSubAdmin(db, profile) {
  const role = byId(db.roles, profile.rbacRoleId);
  return {
    ...profile,
    userId: userRef(db, profile.userId),
    rbacRoleId: role ? { _id: role._id, name: role.name, description: role.description } : null,
    createdBy: userRef(db, profile.createdBy),
  };
}

function findSubOrder(db, subOrderId) {
  for (const order of db.masterOrders) {
    const item = order.subOrders.find((entry) => entry._id === subOrderId);
    if (item) return { order, item };
  }
  return null;
}

// ---- auth --------------------------------------------------------------

function permissionsOf(db, user) {
  if (user.roleType !== "sub_admin") return null;
  const profile = db.subAdminProfiles.find((item) => item.userId === user._id);
  const role = profile && byId(db.roles, profile.rbacRoleId);
  return normalizePermissions(role?.permissions);
}

function issueTokens(user) {
  return {
    accessToken: `mockaccess.${user._id}.${Date.now() + ACCESS_TTL_MS}`,
    refreshToken: `mockrefresh.${user._id}`,
  };
}

function authenticate(db, header, anyRole = false) {
  const token = /^Bearer (.+)$/.exec(header || "")?.[1];
  if (!token) throw new Fail(401, "Authentication required");
  const [kind, userId, expires] = token.split(".");
  if (kind !== "mockaccess" || !isId(userId)) throw new Fail(401, "Invalid access token");
  if (Date.now() > Number(expires)) throw new Fail(401, "Access token expired");
  const user = byId(db.users, userId);
  if (!user) throw new Fail(401, "User not found");
  if (!user.isActive) throw new Fail(401, "Account is blocked");
  if (!anyRole && !ADMIN_TYPES.includes(user.roleType)) throw new Fail(403, "Admin access only");
  return user;
}

function authorize(db, user, route) {
  if (route.anyRole || user.roleType === "super_admin") return;
  if (route.superOnly) throw new Fail(403, "Only a super admin can do this");
  const [module, action] = route.perm.split(".");
  if (!permissionsOf(db, user)?.[module]?.[action]) throw new Fail(403, `You need the ${route.perm} permission`);
}

// ---- routes ------------------------------------------------------------

const ok = (message, data, { statusCode = 200, meta } = {}) => ({ statusCode, message, data, meta });

const routes = [];
function route(method, path, options, handler) {
  const keys = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, key) => (keys.push(key), "([^/]+)"))}$`);
  routes.push({ method, pattern, keys, handler, ...options });
}

function sessionUser(db, user) {
  const permissions = permissionsOf(db, user);
  return { ...userRef(db, user._id), id: user._id, ...(permissions ? { permissions } : {}) };
}

route("POST", "/auth/login", { public: true }, ({ db, body }) => {
  const identifier = given(body.identifier) ? body.identifier : body.email;
  check([
    [!str(identifier, 3), given(body.identifier) ? "identifier" : "email", "email or identifier is required"],
    [!given(body.identifier) && given(body.email) && !EMAIL_RE.test(String(body.email).trim()), "email", "email must be a valid email"],
    [!str(body.password, 1), "password", "password is required"],
  ]);
  const key = identifier.trim().toLowerCase();
  const user = db.users.find((item) => item.email === key || item.phone === identifier.trim());
  if (!user) throw new Fail(401, "Invalid credentials");
  if (!user.isActive) throw new Fail(403, "This account is blocked");
  const tokens = issueTokens(user);
  return ok("Login successful", { ...tokens, tokens, user: sessionUser(db, user) });
});

route("GET", "/auth/me", { anyRole: true }, ({ db, actor }) => ok("Current user retrieved", sessionUser(db, actor)));

route("POST", "/auth/refresh-token", { public: true }, ({ db, body }) => {
  const [kind, userId] = String(body.refreshToken || "").split(".");
  const user = kind === "mockrefresh" ? byId(db.users, userId) : null;
  if (!user || !user.isActive) throw new Fail(401, "Invalid refresh token");
  return ok("Token refreshed", issueTokens(user));
});

// Password recovery. Proposed in the vendor and customer API docs; not in v1.1.0 yet.
// The real backend emails a link to /reset-password?token=…; the mock hands the token back
// as demoResetToken so the demo can open that page without an inbox.
route("POST", "/auth/forgot-password", { public: true }, ({ db, body }) => {
  check([[!str(body.identifier, 3), "identifier", "identifier is required, email or phone"]]);
  const key = body.identifier.trim().toLowerCase();
  const user = db.users.find((item) => item.email === key || item.phone === body.identifier.trim());
  const demoResetToken = user && ADMIN_TYPES.includes(user.roleType) ? `mockreset.${user._id}` : undefined;
  return ok("If that account exists, a reset link has been sent.", demoResetToken ? { demoResetToken } : {});
});

route("POST", "/auth/reset-password", { public: true }, ({ db, body }) => {
  check([
    [!str(body.resetToken, 3), "resetToken", "resetToken is required"],
    [!strongPassword(body.newPassword), "newPassword", PASSWORD_MESSAGE],
  ]);
  const [kind, userId] = String(body.resetToken).split(".");
  if (kind !== "mockreset" || !byId(db.users, userId)) throw new Fail(400, "This reset link is invalid or has expired");
  return ok("Password updated. Log in with the new password.", null);
});

// 1. Dashboard, reports and system configuration

route("GET", "/admin/dashboard", { perm: "reports.read" }, ({ db }) => {
  const group = (rows, keyOf, start, add) => {
    const map = new Map();
    for (const row of rows) {
      const key = keyOf(row);
      map.set(key, add(map.get(key) || { _id: key, ...start }, row));
    }
    return [...map.values()];
  };
  return ok("Admin dashboard summary retrieved", {
    usersByRole: group(db.users, (row) => row.roleType, { count: 0, activeCount: 0 }, (acc, row) => ({ ...acc, count: acc.count + 1, activeCount: acc.activeCount + (row.isActive ? 1 : 0) })),
    vendorsByKyc: group(db.vendorProfiles, (row) => row.kycStatus, { count: 0, activeStores: 0 }, (acc, row) => ({ ...acc, count: acc.count + 1, activeStores: acc.activeStores + (row.isStoreActive ? 1 : 0) })),
    revenueMetrics: group(db.masterOrders, (row) => row.paymentStatus, { orderCount: 0, grossMerchandiseVolume: 0 }, (acc, row) => ({ ...acc, orderCount: acc.orderCount + 1, grossMerchandiseVolume: acc.grossMerchandiseVolume + row.grandTotal })),
    productsByStatus: group(db.products.filter((row) => !row.isDeleted), (row) => row.status, { count: 0 }, (acc) => ({ ...acc, count: acc.count + 1 })),
    ordersByStatus: group(db.masterOrders.flatMap((row) => row.subOrders), (row) => row.orderStatus, { count: 0 }, (acc) => ({ ...acc, count: acc.count + 1 })),
    affiliateSummary: {
      affiliates: db.affiliateProfiles.length,
      activeAffiliates: db.affiliateProfiles.filter((row) => byId(db.users, row.userId)?.isActive).length,
      pendingCommission: db.affiliateCommissions.filter((row) => ["pending", "approved"].includes(row.status)).reduce((sum, row) => sum + row.amount, 0),
      paidCommission: db.affiliateCommissions.filter((row) => row.status === "paid").reduce((sum, row) => sum + row.amount, 0),
    },
    recentOrders: [...db.masterOrders].sort(newestFirst).slice(0, 10).map((order) => populateOrder(db, order)),
  });
});

route("GET", "/admin/reports/onboarding", { perm: "reports.read" }, ({ db, query }) => {
  if (given(query.year) && query.year !== "") {
    const year = Number(query.year);
    check([[!(Number.isInteger(year) && year >= 2020 && year <= 2035), "year", "year must be an integer from 2020 to 2035"]]);
  }
  const year = query.year ? Number(query.year) : new Date().getFullYear();
  const map = new Map();
  for (const vendor of db.vendorProfiles) {
    const created = new Date(vendor.createdAt);
    if (!vendor.onboardedByExecutiveId || created.getUTCFullYear() !== year) continue;
    const month = created.getUTCMonth() + 1;
    const key = `${vendor.onboardedByExecutiveId}|${month}`;
    const row = map.get(key) || { _id: { executiveId: vendor.onboardedByExecutiveId, month }, totalVendors: 0, approvedKyc: 0 };
    row.totalVendors += 1;
    if (vendor.kycStatus === "approved") row.approvedKyc += 1;
    map.set(key, row);
  }
  const report = [...map.values()].map((row) => {
    const executive = byId(db.users, row._id.executiveId);
    return { _id: row._id, executiveName: executive?.name || "", executiveEmail: executive?.email || "", totalVendors: row.totalVendors, approvedKyc: row.approvedKyc };
  });
  return ok("Vendor onboarding report retrieved", { year, report });
});

function dateRange(query) {
  const start = query.startDate ? new Date(query.startDate) : null;
  const end = query.endDate ? new Date(query.endDate) : null;
  check([
    [start && Number.isNaN(start.getTime()), "startDate", "startDate must be an ISO date"],
    [end && Number.isNaN(end.getTime()), "endDate", "endDate must be an ISO date"],
  ]);
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(query.endDate)) end.setUTCHours(23, 59, 59, 999);
  return (row) => (!start || new Date(row.createdAt) >= start) && (!end || new Date(row.createdAt) <= end);
}

route("GET", "/admin/reports/revenue", { perm: "reports.read" }, ({ db, query }) => {
  const groupBy = enumQuery(query, "groupBy", ["day", "month", "vendor", "category"]) || "month";
  const inRange = dateRange(query);
  const map = new Map();
  const bucket = (key, label) => {
    if (!map.has(key)) map.set(key, { _id: key, ...(label ? { name: label } : {}), orders: new Set(), grossMerchandiseVolume: 0, platformCommission: 0, refunds: 0 });
    return map.get(key);
  };
  for (const order of db.masterOrders.filter(inRange)) {
    if (!["paid", "refunded"].includes(order.paymentStatus)) continue;
    for (const item of order.subOrders) {
      for (const line of item.items) {
        const product = byId(db.products, line.productId);
        const category = product && byId(db.categories, product.categoryId);
        const percent = category?.commissionPercent ?? db.systemConfig.defaultVendorCommissionPercent;
        let row;
        if (groupBy === "day") row = bucket(order.createdAt.slice(0, 10));
        else if (groupBy === "month") row = bucket(order.createdAt.slice(0, 7));
        else if (groupBy === "vendor") row = bucket(item.vendorId, byId(db.vendorProfiles, item.vendorId)?.storeName || "Unknown vendor");
        else row = bucket(category?._id || "uncategorised", category?.name || "Uncategorised");
        const refunded = order.paymentStatus === "refunded" || ["cancelled", "returned"].includes(item.orderStatus);
        row.orders.add(order._id);
        row.grossMerchandiseVolume += line.totalPrice;
        if (refunded) row.refunds += line.totalPrice;
        else row.platformCommission += Math.round((line.totalPrice * percent) / 100);
      }
    }
  }
  const rows = [...map.values()].map((row) => ({ ...row, orders: row.orders.size })).sort((a, b) => String(a._id).localeCompare(String(b._id)));
  return ok("Revenue report retrieved", rows);
});

route("GET", "/admin/reports/export", { perm: "reports.read" }, ({ db, query }) => {
  const rows = db.masterOrders.filter(dateRange(query)).sort(newestFirst);
  const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const lines = [["Order Number", "Date", "Customer", "Email", "Gateway", "Payment Status", "Coupon", "Total"]];
  for (const order of rows) {
    const customer = userRef(db, order.customerId);
    lines.push([order.orderNumber, order.createdAt.slice(0, 10), customer?.name, customer?.email, order.paymentGateway, order.paymentStatus, order.couponCode, order.grandTotal]);
  }
  return new Response(lines.map((line) => line.map(cell).join(",")).join("\n"), {
    status: 200,
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="orders-report-${now().slice(0, 10)}.csv"` },
  });
});

const CONFIG_FIELDS = {
  defaultVendorCommissionPercent: [0, 100],
  defaultAffiliateCommissionPercent: [0, 100],
  flatShippingRate: [0, Infinity],
  freeShippingThreshold: [0, Infinity],
};

function applyConfig(db, body, keys) {
  check(keys.map((key) => {
    const [min, max] = CONFIG_FIELDS[key];
    return [given(body[key]) && !num(body[key], min, max), key, `${key} must be a number ${max === Infinity ? `of ${min} or more` : `from ${min} to ${max}`}`];
  }));
  for (const key of keys) if (given(body[key])) db.systemConfig[key] = body[key];
  db.systemConfig.updatedAt = now();
  return db.systemConfig;
}

route("GET", "/admin/system-config", { perm: "systemConfig.read" }, ({ db }) => ok("System configuration retrieved", db.systemConfig));

route("PUT", "/admin/system-config", { perm: "systemConfig.update", write: true }, ({ db, body }) =>
  ok("System configuration updated", applyConfig(db, body, Object.keys(CONFIG_FIELDS))),
);

function applyTemplate(db, key, body) {
  check([
    [!str(key, 2), "key", "key is required"],
    [given(body.name) && !str(body.name, 2, 120), "name", "name must be 2-120 characters"],
    [given(body.subject) && !str(body.subject, 2, 300), "subject", "subject must be 2-300 characters"],
    [given(body.body) && !str(body.body, 2), "body", "body must be at least 2 characters"],
    [given(body.isActive) && typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"],
  ]);
  const template = db.emailTemplates.find((item) => item.key === key);
  if (!template) throw new Fail(404, `Email template '${key}' not found`);
  for (const field of ["name", "subject", "body"]) if (given(body[field])) template[field] = body[field].trim();
  if (given(body.isActive)) template.isActive = body.isActive;
  template.updatedAt = now();
  return template;
}

route("GET", "/admin/email-templates", { perm: "systemConfig.read" }, ({ db }) => ok("Email templates retrieved", db.emailTemplates));

route("PUT", "/admin/email-templates", { perm: "systemConfig.update", write: true }, ({ db, body }) => {
  if (given(body.templates)) {
    check([[!Array.isArray(body.templates) || body.templates.length === 0, "templates", "templates must be a non-empty array"]]);
    const updated = body.templates.map((item) => applyTemplate(db, item?.key, item || {}));
    return ok("Email templates updated", updated);
  }
  return ok("Email template updated", applyTemplate(db, body.key, body));
});

route("PUT", "/admin/email-templates/:key", { perm: "systemConfig.update", write: true }, ({ db, params, body }) =>
  ok("Email template updated", applyTemplate(db, params.key, body)),
);

route("POST", "/notifications/test", { superOnly: true, write: true }, ({ db, body }) => {
  check([
    [!["sms", "email"].includes(body.type), "type", "type must be 'sms' or 'email'"],
    [!str(body.recipient, 3), "recipient", "recipient must be at least 3 characters"],
    [!str(body.message, 2), "message", "message must be at least 2 characters"],
  ]);
  const entry = { _id: oid(), type: body.type, recipient: body.recipient.trim(), message: body.message.trim(), status: "sent", createdAt: now() };
  db.notificationLog.unshift(entry);
  return ok(`Test ${body.type} sent`, entry);
});

// 2. RBAC roles and sub-admins

function roleRules(body, partial) {
  return [
    [(!partial || given(body.name)) && !str(body.name, 2, 100), "name", "name must be 2-100 characters"],
    [given(body.description) && !str(body.description, 0, 300), "description", "description can be at most 300 characters"],
    [given(body.permissions) && (typeof body.permissions !== "object" || body.permissions === null || Array.isArray(body.permissions)), "permissions", "permissions must be an object"],
  ];
}

function assertUniqueRole(db, name, exceptId) {
  if (db.roles.some((item) => item._id !== exceptId && item.name.toLowerCase() === name.trim().toLowerCase())) {
    throw new Fail(409, "A role with this name already exists");
  }
}

route("POST", "/admin/roles", { superOnly: true, write: true }, ({ db, body }) => {
  check(roleRules(body, false));
  assertUniqueRole(db, body.name);
  const role = { _id: oid(), name: body.name.trim(), description: (body.description || "").trim(), permissions: normalizePermissions(body.permissions), createdAt: now(), updatedAt: now() };
  db.roles.push(role);
  return ok("Role created", role, { statusCode: 201 });
});

route("GET", "/admin/roles", { perm: "systemConfig.read" }, ({ db }) => ok("Roles retrieved", [...db.roles].sort(newestFirst)));

route("PUT", "/admin/roles/:roleId", { superOnly: true, write: true }, ({ db, params, body }) => {
  requireId(params.roleId, "roleId");
  const role = byId(db.roles, params.roleId);
  if (!role) throw new Fail(404, "Role not found");
  check(roleRules(body, true));
  if (given(body.name)) {
    assertUniqueRole(db, body.name, role._id);
    role.name = body.name.trim();
  }
  if (given(body.description)) role.description = body.description.trim();
  if (given(body.permissions)) role.permissions = normalizePermissions(body.permissions);
  role.updatedAt = now();
  return ok("Role updated", role);
});

route("POST", "/admin/sub-admins", { superOnly: true, write: true }, ({ db, body, actor }) => {
  const password = body.password;
  check([
    [!str(body.name, 2, 120), "name", "name must be 2-120 characters"],
    [!(typeof body.email === "string" && EMAIL_RE.test(body.email.trim())), "email", "email must be a valid email"],
    [given(body.phone) && !PHONE_RE.test(String(body.phone)), "phone", "phone must look like +919876543210"],
    [!strongPassword(password), "password", PASSWORD_MESSAGE],
    [!isId(body.rbacRoleId), "rbacRoleId", "rbacRoleId must be a valid ObjectId"],
    [!str(body.department, 2, 100), "department", "department must be 2-100 characters"],
  ]);
  if (!byId(db.roles, body.rbacRoleId)) throw new Fail(404, "Role not found");
  const email = body.email.trim().toLowerCase();
  if (db.users.some((item) => item.email === email)) throw new Fail(409, "A user with this email already exists");
  const user = { _id: oid(), name: body.name.trim(), email, phone: body.phone || "", roleType: "sub_admin", isActive: true, createdAt: now() };
  const profile = { _id: oid(), userId: user._id, rbacRoleId: body.rbacRoleId, department: body.department.trim(), createdBy: actor._id, createdAt: now() };
  db.users.push(user);
  db.subAdminProfiles.push(profile);
  return ok("Sub-admin created", populateSubAdmin(db, profile), { statusCode: 201 });
});

route("GET", "/admin/sub-admins", { superOnly: true }, ({ db }) =>
  ok("Sub-admins retrieved", [...db.subAdminProfiles].sort(newestFirst).map((item) => populateSubAdmin(db, item))),
);

route("PATCH", "/admin/sub-admins/:adminId/status", { superOnly: true, write: true }, ({ db, params, body }) => {
  requireId(params.adminId, "adminId");
  check([[typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"]]);
  const user = byId(db.users, params.adminId);
  if (!user || user.roleType !== "sub_admin") throw new Fail(404, "Sub-admin not found");
  user.isActive = body.isActive;
  return ok(body.isActive ? "Sub-admin unblocked" : "Sub-admin blocked", userRef(db, user._id));
});

// 3. Users, vendors and KYC

route("GET", "/admin/users", { perm: "users.read" }, ({ db, query }) => {
  const roleType = enumQuery(query, "roleType", ROLE_TYPES);
  const isActive = boolQuery(query, "isActive");
  const match = searchMatch([(row) => row.name, (row) => row.email, (row) => row.phone], query.search);
  const rows = db.users
    .filter((row) => (!roleType || row.roleType === roleType) && (isActive === undefined || row.isActive === isActive) && match(row))
    .sort(newestFirst)
    .map((row) => {
      const result = { ...userRef(db, row._id), createdAt: row.createdAt };
      if (row.roleType === "customer") {
        const orders = db.masterOrders.filter((order) => order.customerId === row._id);
        result.orderCount = orders.length;
        result.totalSpent = orders.filter((order) => order.paymentStatus === "paid").reduce((sum, order) => sum + order.grandTotal, 0);
      }
      return result;
    });
  const { data, meta } = paginate(rows, query);
  return ok("Users retrieved", data, { meta });
});

route("POST", "/admin/users", { perm: "users.create", write: true }, ({ db, body, actor }) => {
  const isVendor = body.roleType === "vendor";
  check([
    [!str(body.name, 2, 120), "name", "name must be 2-120 characters"],
    [!(typeof body.email === "string" && EMAIL_RE.test(body.email.trim())), "email", "email must be a valid email"],
    [!PHONE_RE.test(String(body.phone ?? "")), "phone", "phone must look like +919876543210"],
    [!(isVendor && !given(body.password)) && !strongPassword(body.password), "password", PASSWORD_MESSAGE],
    [!["customer", "vendor"].includes(body.roleType), "roleType", "roleType must be customer or vendor"],
    [isVendor && !str(body.storeName, 3, 150), "storeName", "storeName must be 3-150 characters for a vendor"],
    [given(body.businessName) && body.businessName !== "" && !str(body.businessName, 3, 200), "businessName", "businessName must be 3-200 characters"],
  ]);
  const email = body.email.trim().toLowerCase();
  if (db.users.some((item) => item.email === email)) throw new Fail(409, "A user with this email already exists");
  if (db.users.some((item) => item.phone === body.phone)) throw new Fail(409, "A user with this phone already exists");
  const user = { _id: oid(), name: body.name.trim(), email, phone: body.phone, roleType: body.roleType, isActive: true, createdAt: now() };
  db.users.push(user);
  let vendorProfile = null;
  if (isVendor) {
    vendorProfile = {
      _id: oid(),
      userId: user._id,
      storeName: body.storeName.trim(),
      businessName: (body.businessName || body.storeName).trim(),
      gstin: "",
      pan: "",
      kycStatus: "not_submitted",
      isStoreActive: false,
      onboardedByExecutiveId: actor._id,
      kycRemarks: "",
      kycDocuments: [],
      createdAt: now(),
    };
    db.vendorProfiles.push(vendorProfile);
  }
  const welcome = isVendor && !given(body.password) ? ". We emailed them a link to set a password" : "";
  return ok(`${isVendor ? "Vendor login created" : "Customer login created"}${welcome}`, { user: userRef(db, user._id), ...(vendorProfile ? { vendorProfile: populateVendor(db, vendorProfile) } : {}) }, { statusCode: 201 });
});

route("PATCH", "/admin/users/:userId/status", { perm: "users.update", write: true }, ({ db, params, body, actor }) => {
  requireId(params.userId, "userId");
  check([[typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"]]);
  const user = byId(db.users, params.userId);
  if (!user) throw new Fail(404, "User not found");
  if (user.roleType === "super_admin") throw new Fail(400, "A super admin cannot be blocked");
  if (user._id === actor._id) throw new Fail(400, "You cannot block your own account");
  user.isActive = body.isActive;
  return ok(body.isActive ? "User unblocked" : "User blocked", userRef(db, user._id));
});

route("GET", "/admin/vendors", { perm: "vendors.read" }, ({ db, query, actor }) => {
  const kycStatus = enumQuery(query, "kycStatus", KYC_STATUSES);
  const isStoreActive = boolQuery(query, "isStoreActive");
  // executiveId=me is proposed in the vendor API doc: it resolves to the caller.
  if (query.executiveId === "me") query.executiveId = actor._id;
  if (query.executiveId) requireId(query.executiveId, "executiveId");
  const match = searchMatch([(row) => row.storeName, (row) => row.businessName, (row) => row.gstin, (row) => row.pan], query.search);
  const rows = db.vendorProfiles
    .filter((row) => (!kycStatus || row.kycStatus === kycStatus) && (isStoreActive === undefined || row.isStoreActive === isStoreActive) && (!query.executiveId || row.onboardedByExecutiveId === query.executiveId) && match(row))
    .sort(newestFirst)
    .map((row) => populateVendor(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("Vendors retrieved", data, { meta });
});

route("PATCH", "/admin/vendors/:vendorId/status", { perm: "vendors.update", write: true }, ({ db, params, body }) => {
  requireId(params.vendorId, "vendorId");
  check([[typeof body.isStoreActive !== "boolean", "isStoreActive", "isStoreActive must be a boolean"]]);
  const vendor = byId(db.vendorProfiles, params.vendorId);
  if (!vendor) throw new Fail(404, "Vendor not found");
  vendor.isStoreActive = body.isStoreActive;
  return ok(body.isStoreActive ? "Store activated" : "Store deactivated", populateVendor(db, vendor));
});

// Proposed in the vendor API doc; not in v1.1.0 yet.
route("PATCH", "/admin/vendors/:vendorId/executive", { perm: "vendors.update", write: true }, ({ db, params, body }) => {
  requireId(params.vendorId, "vendorId");
  check([[!isId(body.executiveId), "executiveId", "executiveId must be a valid ObjectId"]]);
  const vendor = byId(db.vendorProfiles, params.vendorId);
  if (!vendor) throw new Fail(404, "Vendor not found");
  const executive = byId(db.users, body.executiveId);
  if (!executive || executive.roleType !== "sub_admin") throw new Fail(400, "executiveId must belong to a sub-admin");
  if (!executive.isActive) throw new Fail(400, "That sub-admin is blocked");
  vendor.onboardedByExecutiveId = executive._id;
  return ok(`Vendor assigned to ${executive.name}`, populateVendor(db, vendor));
});

route("GET", "/admin/kyc/submissions", { perm: "kyc.read" }, ({ db, query }) => {
  const kycStatus = enumQuery(query, "kycStatus", KYC_STATUSES);
  const rows = db.vendorProfiles
    .filter((row) => (kycStatus ? row.kycStatus === kycStatus : row.kycStatus !== "not_submitted"))
    .sort(newestFirst)
    .map((row) => populateVendor(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("KYC submissions retrieved", data, { meta });
});

route("PATCH", "/admin/kyc/:vendorId/review", { perm: "kyc.update", write: true }, ({ db, params, body, actor }) => {
  requireId(params.vendorId, "vendorId");
  check([
    [!["approved", "rejected", "correction_required"].includes(body.action), "action", "action must be approved, rejected or correction_required"],
    [!str(body.remarks, 2), "remarks", "remarks must be at least 2 characters"],
  ]);
  const vendor = byId(db.vendorProfiles, params.vendorId);
  if (!vendor) throw new Fail(404, "Vendor not found");
  vendor.kycStatus = body.action;
  vendor.kycRemarks = body.remarks.trim();
  vendor.kycReviewedBy = actor._id;
  vendor.kycReviewedAt = now();
  if (body.action === "approved") vendor.isStoreActive = true;
  if (body.action === "rejected") vendor.isStoreActive = false;
  return ok("KYC review saved", populateVendor(db, vendor));
});

// 4. Categories and products

const listCategories = ({ db }) => ok("Categories retrieved", [...db.categories].sort((a, b) => a.name.localeCompare(b.name)));
route("GET", "/admin/categories", { perm: "categories.read" }, listCategories);
route("GET", "/categories/admin", { perm: "categories.read" }, listCategories);

function categoryRules(body, partial) {
  return [
    [(!partial || given(body.name)) && !str(body.name, 2, 100), "name", "name must be 2-100 characters"],
    [given(body.parentId) && body.parentId !== null && !isId(body.parentId), "parentId", "parentId must be an ObjectId or null"],
    [given(body.image) && typeof body.image !== "string", "image", "image must be a string"],
    [given(body.isActive) && typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"],
    [given(body.commissionPercent) && !num(body.commissionPercent, 0, 100), "commissionPercent", "commissionPercent must be from 0 to 100"],
  ];
}

function slugFor(db, name, exceptId) {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "category";
  let slug = base;
  for (let n = 2; db.categories.some((item) => item._id !== exceptId && item.slug === slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

route("POST", "/categories/admin", { perm: "categories.create", write: true }, ({ db, body }) => {
  check(categoryRules(body, false));
  if (body.parentId && !byId(db.categories, body.parentId)) throw new Fail(404, "Parent category not found");
  const category = {
    _id: oid(),
    name: body.name.trim(),
    slug: slugFor(db, body.name),
    parentId: body.parentId || null,
    image: body.image || "",
    isActive: body.isActive ?? true,
    commissionPercent: body.commissionPercent ?? 10,
    createdAt: now(),
  };
  db.categories.push(category);
  return ok("Category created", category, { statusCode: 201 });
});

route("PUT", "/categories/admin/:categoryId", { perm: "categories.update", write: true }, ({ db, params, body }) => {
  requireId(params.categoryId, "categoryId");
  const category = byId(db.categories, params.categoryId);
  if (!category) throw new Fail(404, "Category not found");
  check(categoryRules(body, true));
  if (body.parentId === category._id) throw new Fail(400, "A category cannot be its own parent");
  if (body.parentId && !byId(db.categories, body.parentId)) throw new Fail(404, "Parent category not found");
  if (given(body.name)) {
    category.name = body.name.trim();
    category.slug = slugFor(db, body.name, category._id);
  }
  for (const key of ["parentId", "image", "isActive", "commissionPercent"]) if (given(body[key])) category[key] = body[key];
  return ok("Category updated", category);
});

route("DELETE", "/categories/admin/:categoryId", { perm: "categories.delete", write: true }, ({ db, params }) => {
  requireId(params.categoryId, "categoryId");
  const category = byId(db.categories, params.categoryId);
  if (!category) throw new Fail(404, "Category not found");
  const children = db.categories.filter((item) => item.parentId === category._id).length;
  const products = db.products.filter((item) => !item.isDeleted && (item.categoryId === category._id || item.subCategoryId === category._id)).length;
  if (children || products) {
    const parts = [children && `${children} sub-categor${children === 1 ? "y" : "ies"}`, products && `${products} product${products === 1 ? "" : "s"}`].filter(Boolean);
    throw new Fail(409, `Category is still used by ${parts.join(" and ")}`);
  }
  db.categories = db.categories.filter((item) => item._id !== category._id);
  return ok("Category deleted", { _id: category._id });
});

route("GET", "/admin/products", { perm: "products.read" }, ({ db, query }) => {
  const approvalStatus = enumQuery(query, "approvalStatus", ["pending", "approved", "rejected"]);
  if (query.vendorId) requireId(query.vendorId, "vendorId");
  if (query.categoryId) requireId(query.categoryId, "categoryId");
  const rows = db.products
    .filter((row) => !row.isDeleted && (!approvalStatus || row.approvalStatus === approvalStatus) && (!query.vendorId || row.vendorId === query.vendorId) && (!query.categoryId || row.categoryId === query.categoryId))
    .sort(newestFirst)
    .map((row) => populateProduct(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("Products retrieved", data, { meta });
});

function liveProduct(db, productId) {
  requireId(productId, "productId");
  const product = byId(db.products, productId);
  if (!product || product.isDeleted) throw new Fail(404, "Product not found");
  return product;
}

route("PUT", "/admin/products/:productId", { perm: "products.update", write: true }, ({ db, params, body }) => {
  const product = liveProduct(db, params.productId);
  const input = { ...body };
  if (!given(input.title) && given(input.name)) input.title = input.name;
  if (!given(input.sellingPrice) && given(input.price)) input.sellingPrice = input.price;
  const price = given(input.sellingPrice) ? input.sellingPrice : product.sellingPrice;
  const dims = input.dimensionsCm;
  check([
    [given(input.title) && !str(input.title, 3, 300), "title", "title must be 3-300 characters"],
    [given(input.description) && !str(input.description, 10), "description", "description must be at least 10 characters"],
    [given(input.sellingPrice) && !(num(input.sellingPrice) && input.sellingPrice > 0), "sellingPrice", "sellingPrice must be greater than 0"],
    [given(input.mrp) && !(num(input.mrp) && input.mrp >= price), "mrp", "mrp must be at least the selling price"],
    [given(input.stock) && !(Number.isInteger(input.stock) && input.stock >= 0), "stock", "stock must be a whole number of 0 or more"],
    [given(input.sku) && !str(input.sku, 2, 50), "sku", "sku must be 2-50 characters"],
    [given(input.categoryId) && !isId(input.categoryId), "categoryId", "categoryId must be a valid ObjectId"],
    [given(input.subCategoryId) && input.subCategoryId !== null && !isId(input.subCategoryId), "subCategoryId", "subCategoryId must be an ObjectId or null"],
    [given(input.weightGrams) && !num(input.weightGrams, 0), "weightGrams", "weightGrams must be 0 or more"],
    [given(dims) && !(dims && ["length", "width", "height"].every((key) => num(dims[key], 0))), "dimensionsCm", "dimensionsCm needs numeric length, width and height"],
    [given(input.specifications) && !(Array.isArray(input.specifications) && input.specifications.every((item) => item && typeof item.key === "string" && typeof item.value === "string")), "specifications", "specifications must be an array of { key, value }"],
    [given(input.images) && !(Array.isArray(input.images) && input.images.every((item) => typeof item === "string")), "images", "images must be an array of URLs"],
  ]);
  if (input.categoryId && !byId(db.categories, input.categoryId)) throw new Fail(404, "Category not found");
  if (input.subCategoryId && !byId(db.categories, input.subCategoryId)) throw new Fail(404, "Sub-category not found");
  for (const key of ["title", "description", "sku"]) if (given(input[key])) product[key] = input[key].trim();
  for (const key of ["sellingPrice", "mrp", "stock", "categoryId", "subCategoryId", "weightGrams", "dimensionsCm", "specifications", "images"]) if (given(input[key])) product[key] = input[key];
  product.updatedAt = now();
  return ok("Product updated", populateProduct(db, product));
});

route("PATCH", "/admin/products/:productId/status", { perm: "products.update", write: true }, ({ db, params, body }) => {
  const product = liveProduct(db, params.productId);
  check([
    [!["active", "inactive"].includes(body.status), "status", "status must be active or inactive"],
    [given(body.reason) && !(typeof body.reason === "string" && body.reason.length <= 500), "reason", "reason can be at most 500 characters"],
  ]);
  if (body.status === "active" && product.approvalStatus !== "approved") throw new Fail(400, "Only an approved product can be made live");
  product.status = body.status;
  product.statusReason = (body.reason || "").trim();
  product.updatedAt = now();
  return ok(body.status === "active" ? "Product is live" : "Product taken down", populateProduct(db, product));
});

route("PATCH", "/admin/products/:productId/approval", { perm: "products.update", write: true }, ({ db, params, body }) => {
  check([
    [!isId(params.productId), "productId", "productId must be a valid 24-character ObjectId"],
    [!["approved", "rejected"].includes(body.approvalStatus), "approvalStatus", "approvalStatus must be approved or rejected"],
    [body.approvalStatus === "rejected" && !str(body.rejectionReason, 3), "rejectionReason", "rejectionReason must be at least 3 characters"],
  ]);
  const product = byId(db.products, params.productId);
  if (!product || product.isDeleted) throw new Fail(404, "Product not found");
  product.approvalStatus = body.approvalStatus;
  if (body.approvalStatus === "approved") {
    product.rejectionReason = "";
    if (product.status === "draft") product.status = "active";
  } else {
    product.rejectionReason = body.rejectionReason.trim();
    product.status = "inactive";
  }
  return ok(body.approvalStatus === "approved" ? "Product approved" : "Product rejected", product);
});

// 5. Orders, payments and logistics

route("GET", "/admin/orders", { perm: "orders.read" }, ({ db, query }) => {
  const paymentStatus = enumQuery(query, "paymentStatus", PAYMENT_STATUSES);
  const paymentGateway = enumQuery(query, "paymentGateway", GATEWAYS);
  const match = searchMatch([(row) => row.orderNumber, (row) => row.couponCode], query.search);
  const rows = db.masterOrders
    .filter((row) => (!paymentStatus || row.paymentStatus === paymentStatus) && (!paymentGateway || row.paymentGateway === paymentGateway) && match(row))
    .sort(newestFirst)
    .map((row) => populateOrder(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("Orders retrieved", data, { meta });
});

route("GET", "/admin/orders/:orderId", { perm: "orders.read" }, ({ db, params }) => {
  requireId(params.orderId, "orderId");
  const order = byId(db.masterOrders, params.orderId);
  if (!order) throw new Fail(404, "Order not found");
  return ok("Order details retrieved", populateOrder(db, order));
});

const PRE_DISPATCH = ["received", "processing", "ready_for_dispatch", "partner_assigned"];
const NEXT_STATUS = { processing: ["received"], ready_for_dispatch: ["received", "processing"], cancelled: PRE_DISPATCH };

route("PATCH", "/admin/sub-orders/:subOrderId/status", { perm: "orders.update", write: true }, ({ db, params, body, actor }) => {
  requireId(params.subOrderId, "subOrderId");
  check([
    [!Object.keys(NEXT_STATUS).includes(body.status), "status", "status must be processing, ready_for_dispatch or cancelled"],
    [body.status === "cancelled" && !str(body.cancellationReason, 3), "cancellationReason", "cancellationReason must be at least 3 characters"],
    [given(body.note) && !(typeof body.note === "string" && body.note.length <= 300), "note", "note can be at most 300 characters"],
  ]);
  const found = findSubOrder(db, params.subOrderId);
  if (!found) throw new Fail(404, "Sub-order not found");
  const { order, item } = found;
  if (!NEXT_STATUS[body.status].includes(item.orderStatus)) {
    throw new Fail(400, `Cannot move a sub-order from ${item.orderStatus.replaceAll("_", " ")} to ${body.status.replaceAll("_", " ")}`);
  }
  item.orderStatus = body.status;
  if (body.status === "cancelled") {
    item.cancellationReason = body.cancellationReason.trim();
    for (const line of item.items) {
      const product = byId(db.products, line.productId);
      if (product) product.stock += line.quantity;
    }
    for (const commission of db.affiliateCommissions) {
      if (commission.subOrderId !== item._id || !["pending", "approved"].includes(commission.status)) continue;
      commission.status = "cancelled";
      const profile = byId(db.affiliateProfiles, commission.affiliateId);
      if (profile) profile.pendingEarnings = Math.max(0, profile.pendingEarnings - commission.amount);
    }
    if (order.paymentStatus === "paid" && order.subOrders.every((entry) => entry.orderStatus === "cancelled")) order.paymentStatus = "refunded";
  }
  pushHistory(item, body.status, body.note || item.cancellationReason, actor);
  return ok(body.status === "cancelled" ? "Sub-order cancelled" : "Sub-order status updated", populateSubOrder(db, item));
});

route("GET", "/admin/payments", { perm: "payments.read" }, ({ db, query }) => {
  const paymentStatus = enumQuery(query, "paymentStatus", PAYMENT_STATUSES);
  const paymentGateway = enumQuery(query, "paymentGateway", GATEWAYS);
  const rows = db.masterOrders
    .filter((row) => (!paymentStatus || row.paymentStatus === paymentStatus) && (!paymentGateway || row.paymentGateway === paymentGateway))
    .sort(newestFirst)
    .map((row) => {
      const { subOrders, ...rest } = row;
      return { ...rest, customerId: userRef(db, row.customerId) };
    });
  const { data, meta } = paginate(rows, query);
  return ok("Payments retrieved", data, { meta });
});

route("POST", "/admin/delivery-partners", { perm: "logistics.create", write: true }, ({ db, body }) => {
  check([
    [!str(body.name, 2, 100), "name", "name must be 2-100 characters"],
    [!str(body.code, 2, 50), "code", "code must be 2-50 characters"],
    [given(body.contactPhone) && typeof body.contactPhone !== "string", "contactPhone", "contactPhone must be a string"],
    [!str(body.trackingUrlTemplate, 5), "trackingUrlTemplate", "trackingUrlTemplate must be at least 5 characters"],
    [given(body.isActive) && typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"],
  ]);
  const code = body.code.trim().toUpperCase();
  if (db.deliveryPartners.some((item) => item.code === code)) throw new Fail(409, "A delivery partner with this code already exists");
  const partner = { _id: oid(), name: body.name.trim(), code, contactPhone: body.contactPhone || "", trackingUrlTemplate: body.trackingUrlTemplate.trim(), isActive: body.isActive ?? true, createdAt: now() };
  db.deliveryPartners.push(partner);
  return ok("Delivery partner created", partner, { statusCode: 201 });
});

route("GET", "/admin/delivery-partners", { perm: "logistics.read" }, ({ db }) =>
  ok("Delivery partners retrieved", [...db.deliveryPartners].sort((a, b) => a.name.localeCompare(b.name))),
);

route("POST", "/logistics/assign", { perm: "logistics.update", write: true }, ({ db, body, actor }) => {
  check([
    [!isId(body.subOrderId), "subOrderId", "subOrderId must be a valid ObjectId"],
    [!isId(body.deliveryPartnerId), "deliveryPartnerId", "deliveryPartnerId must be a valid ObjectId"],
    [!str(body.trackingNumber, 2), "trackingNumber", "trackingNumber must be at least 2 characters"],
  ]);
  const found = findSubOrder(db, body.subOrderId);
  if (!found) throw new Fail(404, "Sub-order not found");
  const partner = byId(db.deliveryPartners, body.deliveryPartnerId);
  if (!partner) throw new Fail(404, "Delivery partner not found");
  if (!partner.isActive) throw new Fail(400, "This delivery partner is inactive");
  if (!["ready_for_dispatch", "partner_assigned"].includes(found.item.orderStatus)) throw new Fail(400, `Cannot assign a partner to a ${found.item.orderStatus.replaceAll("_", " ")} sub-order`);
  const trackingNumber = body.trackingNumber.trim();
  Object.assign(found.item, {
    deliveryPartnerId: partner._id,
    trackingNumber,
    trackingUrl: partner.trackingUrlTemplate.replace("{{trackingNumber}}", encodeURIComponent(trackingNumber)),
    orderStatus: "partner_assigned",
  });
  pushHistory(found.item, "partner_assigned", `${partner.name} ${trackingNumber}`, actor);
  return ok("Delivery partner assigned", populateSubOrder(db, found.item));
});

route("PATCH", "/logistics/shipments/:subOrderId/status", { perm: "logistics.update", write: true }, ({ db, params, body, actor }) => {
  requireId(params.subOrderId, "subOrderId");
  check([
    [!["dispatched", "in_transit", "delivered"].includes(body.status), "status", "status must be dispatched, in_transit or delivered"],
    [given(body.note) && typeof body.note !== "string", "note", "note must be a string"],
  ]);
  const found = findSubOrder(db, params.subOrderId);
  if (!found) throw new Fail(404, "Sub-order not found");
  if (!found.item.deliveryPartnerId) throw new Fail(400, "Assign a delivery partner first");
  if (["delivered", "cancelled", "return_requested", "returned"].includes(found.item.orderStatus)) throw new Fail(400, `This sub-order is already ${found.item.orderStatus.replaceAll("_", " ")}`);
  found.item.orderStatus = body.status;
  pushHistory(found.item, body.status, body.note, actor);
  if (body.status === "delivered") {
    for (const commission of db.affiliateCommissions) {
      if (commission.subOrderId === found.item._id && commission.status === "pending") commission.status = "approved";
    }
  }
  return ok("Shipment status updated", populateSubOrder(db, found.item));
});

// 6. Coupons and affiliates

route("GET", "/admin/coupons", { perm: "systemConfig.read" }, ({ db, query }) => {
  const isActive = boolQuery(query, "isActive");
  const match = searchMatch([(row) => row.code], query.search);
  const rows = db.coupons.filter((row) => (isActive === undefined || row.isActive === isActive) && match(row)).sort(newestFirst);
  const { data, meta } = paginate(rows, query);
  return ok("Coupons retrieved", data, { meta });
});

route("PATCH", "/admin/coupons/:couponId", { perm: "systemConfig.update", write: true }, ({ db, params, body }) => {
  requireId(params.couponId, "couponId");
  const coupon = byId(db.coupons, params.couponId);
  if (!coupon) throw new Fail(404, "Coupon not found");
  const validUntil = given(body.validUntil) ? new Date(body.validUntil) : null;
  const value = given(body.discountValue) ? body.discountValue : coupon.discountValue;
  check([
    [given(body.isActive) && typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"],
    [validUntil && Number.isNaN(validUntil.getTime()), "validUntil", "validUntil must be a date"],
    [validUntil && !Number.isNaN(validUntil.getTime()) && validUntil <= new Date(coupon.validFrom), "validUntil", "validUntil must be after validFrom"],
    [given(body.usageLimit) && body.usageLimit !== null && !(Number.isInteger(body.usageLimit) && body.usageLimit >= 1), "usageLimit", "usageLimit must be 1 or more, or null"],
    [given(body.maxDiscountAmount) && body.maxDiscountAmount !== null && !(num(body.maxDiscountAmount) && body.maxDiscountAmount > 0), "maxDiscountAmount", "maxDiscountAmount must be greater than 0 or null"],
    [given(body.minOrderAmount) && !num(body.minOrderAmount, 0), "minOrderAmount", "minOrderAmount must be 0 or more"],
    [given(body.discountValue) && !(num(body.discountValue) && body.discountValue > 0), "discountValue", "discountValue must be greater than 0"],
    [coupon.discountType === "percentage" && num(value) && value > 100, "discountValue", "A percentage discount can be at most 100"],
  ]);
  for (const key of ["isActive", "usageLimit", "maxDiscountAmount", "minOrderAmount", "discountValue"]) if (given(body[key])) coupon[key] = body[key];
  if (validUntil) coupon.validUntil = validUntil.toISOString();
  return ok("Coupon updated", coupon);
});

route("POST", "/admin/coupons", { perm: "systemConfig.create", write: true }, ({ db, body }) => {
  const validFrom = given(body.validFrom) ? new Date(body.validFrom) : new Date();
  const validUntil = new Date(body.validUntil);
  check([
    [!str(body.code, 3, 30), "code", "code must be 3-30 characters"],
    [!["percentage", "flat"].includes(body.discountType), "discountType", "discountType must be percentage or flat"],
    [!num(body.discountValue) || body.discountValue <= 0, "discountValue", "discountValue must be greater than 0"],
    [body.discountType === "percentage" && num(body.discountValue) && body.discountValue > 100, "discountValue", "A percentage discount can be at most 100"],
    [given(body.maxDiscountAmount) && body.maxDiscountAmount !== null && !(num(body.maxDiscountAmount) && body.maxDiscountAmount > 0), "maxDiscountAmount", "maxDiscountAmount must be greater than 0 or null"],
    [given(body.minOrderAmount) && !num(body.minOrderAmount, 0), "minOrderAmount", "minOrderAmount must be 0 or more"],
    [given(body.usageLimit) && body.usageLimit !== null && !(Number.isInteger(body.usageLimit) && body.usageLimit > 0), "usageLimit", "usageLimit must be a positive whole number or null"],
    [Number.isNaN(validFrom.getTime()), "validFrom", "validFrom must be a date"],
    [!given(body.validUntil) || Number.isNaN(validUntil.getTime()), "validUntil", "validUntil is required"],
    [!Number.isNaN(validUntil.getTime()) && !Number.isNaN(validFrom.getTime()) && validUntil <= validFrom, "validUntil", "validUntil must be after validFrom"],
    [given(body.isActive) && typeof body.isActive !== "boolean", "isActive", "isActive must be a boolean"],
  ]);
  const code = body.code.trim().toUpperCase();
  if (db.coupons.some((item) => item.code === code)) throw new Fail(409, "A coupon with this code already exists");
  const coupon = {
    _id: oid(),
    code,
    discountType: body.discountType,
    discountValue: body.discountValue,
    maxDiscountAmount: body.maxDiscountAmount ?? null,
    minOrderAmount: body.minOrderAmount ?? 0,
    usageLimit: body.usageLimit ?? null,
    usedCount: 0,
    validFrom: validFrom.toISOString(),
    validUntil: validUntil.toISOString(),
    isActive: body.isActive ?? true,
    createdAt: now(),
  };
  db.coupons.push(coupon);
  return ok("Coupon created", coupon, { statusCode: 201 });
});

route("GET", "/admin/affiliates", { perm: "affiliates.read" }, ({ db, query }) => {
  const isActive = boolQuery(query, "isActive");
  const match = searchMatch([(row) => byId(db.users, row.userId)?.name, (row) => byId(db.users, row.userId)?.email, (row) => row.referralCode], query.search);
  const rows = db.affiliateProfiles
    .filter((row) => (isActive === undefined || byId(db.users, row.userId)?.isActive === isActive) && match(row))
    .sort(newestFirst)
    .map((row) => populateAffiliate(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("Affiliates retrieved", data, { meta });
});

route("GET", "/admin/affiliates/:affiliateId/commissions", { perm: "affiliates.read" }, ({ db, params, query }) => {
  requireId(params.affiliateId, "affiliateId");
  const status = enumQuery(query, "status", COMMISSION_STATUSES);
  if (!byId(db.affiliateProfiles, params.affiliateId)) throw new Fail(404, "Affiliate not found");
  const rows = db.affiliateCommissions
    .filter((row) => row.affiliateId === params.affiliateId && (!status || row.status === status))
    .sort(newestFirst)
    .map((row) => {
      const order = byId(db.masterOrders, row.masterOrderId);
      const sub = findSubOrder(db, row.subOrderId)?.item;
      return {
        ...row,
        masterOrderId: order ? { _id: order._id, orderNumber: order.orderNumber } : null,
        subOrderId: sub ? { _id: sub._id, orderStatus: sub.orderStatus, subTotal: sub.subTotal } : null,
      };
    });
  const { data, meta } = paginate(rows, query);
  return ok("Affiliate commissions retrieved", data, { meta });
});

route("POST", "/affiliates/admin/commission-rules", { perm: "affiliates.update", write: true }, ({ db, body }) =>
  ok("Commission rules updated", applyConfig(db, body, ["defaultAffiliateCommissionPercent", "defaultVendorCommissionPercent"])),
);

route("POST", "/affiliates/admin/payouts", { perm: "affiliates.update", write: true }, ({ db, body }) => {
  check([
    [!isId(body.affiliateId), "affiliateId", "affiliateId must be a valid ObjectId"],
    [!Array.isArray(body.commissionIds) || body.commissionIds.length === 0, "commissionIds", "commissionIds must be a non-empty array"],
    [Array.isArray(body.commissionIds) && body.commissionIds.some((item) => !isId(item)), "commissionIds", "every commission ID must be a valid ObjectId"],
    [!str(body.payoutReference, 3), "payoutReference", "payoutReference must be at least 3 characters"],
  ]);
  const profile = byId(db.affiliateProfiles, body.affiliateId);
  if (!profile) throw new Fail(404, "Affiliate not found");
  const commissions = body.commissionIds.map((item) => byId(db.affiliateCommissions, item));
  if (commissions.some((item) => !item || item.affiliateId !== profile._id)) throw new Fail(400, "Some commissions do not belong to this affiliate");
  if (commissions.some((item) => item.status !== "approved")) throw new Fail(400, "Only approved commissions can be paid");
  const total = commissions.reduce((sum, item) => sum + item.amount, 0);
  for (const item of commissions) {
    item.status = "paid";
    item.payoutReference = body.payoutReference.trim();
    item.paidAt = now();
  }
  profile.paidEarnings += total;
  profile.pendingEarnings = Math.max(0, profile.pendingEarnings - total);
  return ok("Payout processed", { affiliate: populateAffiliate(db, profile), paidCommissions: commissions.length, totalPaid: total });
});

// 7. Returns. Proposed in the customer API doc; not in v1.1.0 yet.

// ---- category requests from vendors (v1.2.0) ---------------------------------

function populateCategoryRequest(db, row) {
  return { ...row, vendorId: vendorRef(db, row.vendorId), parentId: categoryRef(db, row.parentId), categoryId: row.categoryId ? categoryRef(db, row.categoryId) : null };
}

route("GET", "/admin/category-requests", { perm: "categories.read" }, ({ db, query }) => {
  check([[query.status && !["pending", "approved", "rejected"].includes(query.status), "status", "status must be pending, approved or rejected"]]);
  const rows = (db.categoryRequests || []).filter((row) => !query.status || row.status === query.status).sort(newestFirst).map((row) => populateCategoryRequest(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("Category requests retrieved", data, { meta });
});

route("PATCH", "/admin/category-requests/:requestId", { perm: "categories.create", write: true }, ({ db, params, body, actor }) => {
  requireId(params.requestId, "requestId");
  check([
    [!["approved", "rejected"].includes(body.action), "action", "action must be approved or rejected"],
    [!str(body.remarks, 2), "remarks", "remarks must be at least 2 characters"],
    [given(body.commissionPercent) && !(num(body.commissionPercent, 0) && body.commissionPercent <= 100), "commissionPercent", "commissionPercent must be 0-100"],
  ]);
  const row = byId(db.categoryRequests || [], params.requestId);
  if (!row) throw new Fail(404, "Category request not found");
  if (row.status !== "pending") throw new Fail(409, `This request is already ${row.status}`);
  if (body.action === "approved") {
    const parent = row.parentId ? byId(db.categories, row.parentId) : null;
    const category = {
      _id: oid(), name: row.name, slug: slugFor(db, row.name), parentId: row.parentId || null, image: "", isActive: true,
      commissionPercent: given(body.commissionPercent) ? body.commissionPercent : parent?.commissionPercent ?? 10, createdAt: now(),
    };
    db.categories.push(category);
    row.categoryId = category._id;
  }
  row.status = body.action;
  row.remarks = String(body.remarks).trim();
  row.reviewedBy = actor._id;
  row.reviewedAt = now();
  return ok(body.action === "approved" ? "Request approved and category created" : "Request rejected", populateCategoryRequest(db, row));
});

const RETURN_STATUSES = ["requested", "approved", "rejected", "picked_up", "received", "refunded"];
const RETURN_NEXT = { requested: ["approved", "rejected"], approved: ["picked_up"], picked_up: ["received"], received: ["refunded"] };

function populateReturn(db, row) {
  const order = byId(db.masterOrders, row.masterOrderId);
  return { ...row, customerId: userRef(db, row.customerId), vendorId: vendorRef(db, row.vendorId), orderNumber: order?.orderNumber || "" };
}

route("GET", "/admin/returns", { perm: "orders.read" }, ({ db, query }) => {
  const status = enumQuery(query, "status", RETURN_STATUSES);
  const rows = (db.returns || []).filter((row) => !status || row.status === status).sort(newestFirst).map((row) => populateReturn(db, row));
  const { data, meta } = paginate(rows, query);
  return ok("Returns retrieved", data, { meta });
});

route("PATCH", "/admin/returns/:returnId", { perm: "orders.update", write: true }, ({ db, params, body, actor }) => {
  requireId(params.returnId, "returnId");
  check([
    [!RETURN_STATUSES.slice(1).includes(body.action), "action", "action must be one of approved, rejected, picked_up, received, refunded"],
    [body.action === "rejected" && !str(body.remarks, 3), "remarks", "remarks are required to reject a return"],
    [given(body.refundAmount) && !num(body.refundAmount, 0), "refundAmount", "refundAmount must be a number >= 0"],
  ]);
  const row = byId(db.returns || [], params.returnId);
  if (!row) throw new Fail(404, "Return not found");
  if (!(RETURN_NEXT[row.status] || []).includes(body.action)) throw new Fail(400, `A ${row.status} return cannot move to ${body.action}`);
  const { order, item } = findSubOrder(db, row.subOrderId) || {};
  const itemTotal = row.items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  // v1.2.0: "received" marks the sub-order returned and puts the stock back;
  // "refunded" records the money and cancels affiliate commissions.
  if (body.action === "received") {
    for (const line of row.items) {
      const product = byId(db.products, line.productId);
      if (product) product.stock += line.quantity;
    }
    if (item) {
      item.orderStatus = "returned";
      item.statusHistory.push({ status: "returned", note: "Item received back", updatedBy: actor._id, timestamp: now() });
    }
  }
  if (body.action === "refunded") {
    const amount = given(body.refundAmount) ? body.refundAmount : itemTotal;
    if (amount > itemTotal) throw new Fail(400, "refundAmount cannot be more than the item total");
    row.refundAmount = amount;
    for (const commission of db.affiliateCommissions.filter((entry) => entry.subOrderId === row.subOrderId && ["pending", "approved"].includes(entry.status))) {
      commission.status = "cancelled";
      const profile = byId(db.affiliateProfiles, commission.affiliateId);
      if (profile) profile.pendingEarnings = Math.max(0, profile.pendingEarnings - commission.amount);
    }
    if (order && order.subOrders.every((sub) => ["returned", "cancelled"].includes(sub.orderStatus))) order.paymentStatus = "refunded";
  }
  if (body.action === "rejected" && item) {
    item.orderStatus = "delivered";
    item.statusHistory.push({ status: "delivered", note: "Return rejected", updatedBy: actor._id, timestamp: now() });
  }
  row.status = body.action;
  if (given(body.remarks)) row.remarks = String(body.remarks).trim();
  row.history.push({ status: body.action, note: String(body.remarks || "").trim(), updatedBy: actor._id, timestamp: now() });
  return ok("Return updated", populateReturn(db, row));
});

// ---- entry point -----------------------------------------------------------

function jsonResponse(statusCode, body) {
  return new Response(JSON.stringify(body), { status: statusCode, headers: { "Content-Type": "application/json" } });
}

export async function mockFetch(method, url, { headers = {}, body } = {}) {
  await new Promise((resolve) => setTimeout(resolve, 120));
  const { pathname, searchParams } = new URL(url, "http://mock.local");
  const path = pathname.replace(/^\/api\/v1/, "");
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

    const actor = match.public ? null : authenticate(db, headers.Authorization, match.anyRole);
    if (actor) authorize(db, actor, match);

    const result = match.handler({ db, params, query, body: input || {}, actor });
    if (match.write) save(db);
    if (result instanceof Response) return result;
    return jsonResponse(result.statusCode, {
      success: true,
      statusCode: result.statusCode,
      message: result.message,
      data: result.data,
      ...(result.meta ? { meta: result.meta } : {}),
    });
  } catch (error) {
    if (!(error instanceof Fail)) {
      console.error(error);
      return jsonResponse(500, { success: false, statusCode: 500, message: "Mock server error" });
    }
    return jsonResponse(error.statusCode, {
      success: false,
      statusCode: error.statusCode,
      message: error.message,
      ...(error.errors ? { errors: error.errors } : {}),
    });
  }
}
