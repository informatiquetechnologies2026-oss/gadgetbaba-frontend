import { api } from "../api/shop";

// Opening any page with ?ref=CODE calls POST /affiliate/clicks. The attribution token it
// returns is kept until it expires and sent with POST /checkout as `referral`.
const KEY = "gadgetbaba-attribution";
const CODE_RE = /^[A-Z0-9]{3,30}$/;

export function affiliateLink(path, code) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}${path}?ref=${encodeURIComponent(code)}`;
}

let lastTracked = "";

export async function captureReferral(search, pathname) {
  const code = (new URLSearchParams(search).get("ref") || "").trim().toUpperCase();
  if (!CODE_RE.test(code)) return;
  // React runs effects twice in development; one visit is sent once.
  const visit = `${code}|${pathname}`;
  if (visit === lastTracked) return;
  lastTracked = visit;
  const productId = /^\/product\/([^/]+)/.exec(pathname)?.[1];
  try {
    const { data } = await api.trackClick({ ref: code, landingPath: pathname, ...(productId ? { productId } : {}) });
    if (data?.attribution) localStorage.setItem(KEY, JSON.stringify({ token: data.attribution, code, expiresAt: data.expiresAt }));
  } catch {
    /* tracking never blocks shopping */
  }
}

export function referralToken() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved?.token || (saved.expiresAt && Date.now() > new Date(saved.expiresAt).getTime())) return "";
    return saved.token;
  } catch {
    return "";
  }
}
