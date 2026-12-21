// Referral tracking for the demo. With the API, opening a ?ref= link calls
// POST /affiliate/clicks, which returns an attribution token that checkout sends back.
const REF_KEY = "gadgetbaba-ref";
const CLICKS_KEY = "gadgetbaba-affiliate-clicks";
const WINDOW_DAYS = 30;

// Default affiliate commission from the admin system config.
export const COMMISSION_PERCENT = 5;

const CODE_RE = /^[A-Z0-9]{4,16}$/;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* tracking is best effort */
  }
}

export function affiliateLink(path, code) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}${path}?ref=${encodeURIComponent(code)}`;
}

// Saves the referral (last click wins) and logs the click for the affiliate dashboard.
export function captureReferral(search, path) {
  const code = (new URLSearchParams(search).get("ref") || "").trim().toUpperCase();
  if (!CODE_RE.test(code)) return "";
  const now = Date.now();
  write(REF_KEY, { code, at: now, path });
  const clicks = read(CLICKS_KEY, {});
  const list = clicks[code] || [];
  const last = list[list.length - 1];
  // React runs effects twice in development; one visit counts once.
  if (!last || last.path !== path || now - last.at > 3000) {
    clicks[code] = [...list, { at: now, path }].slice(-200);
    write(CLICKS_KEY, clicks);
  }
  return code;
}

export function activeReferral() {
  const ref = read(REF_KEY, null);
  if (!ref || !CODE_RE.test(ref.code || "")) return null;
  if (Date.now() - ref.at > WINDOW_DAYS * 24 * 3600 * 1000) return null;
  return ref;
}

export function clicksFor(code) {
  return read(CLICKS_KEY, {})[code] || [];
}

export function commissionFor(amount, percent = COMMISSION_PERCENT) {
  return Math.round((amount * percent) / 100);
}
