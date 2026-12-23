import { API_PREFIX, API_URL, USE_MOCK } from "./config";
import { mockFetch } from "./mock/server";

const TOKENS_KEY = "gadgetbaba-admin-session";

export const session = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(TOKENS_KEY)) || {};
    } catch {
      return {};
    }
  },
  set(value) {
    if (value) localStorage.setItem(TOKENS_KEY, JSON.stringify(value));
    else localStorage.removeItem(TOKENS_KEY);
  },
};

export class ApiError extends Error {
  constructor(statusCode, message, errors) {
    const details = Array.isArray(errors) ? errors.map((item) => item?.message || String(item)).filter(Boolean) : [];
    super(details.length ? `${message}: ${details.join("; ")}` : message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

let unauthorizedHandler = () => {};
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

function queryString(query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

function send(method, path, { query, body, token }) {
  const url = `${API_PREFIX}${path}${queryString(query)}`;
  const headers = { Accept: "application/json, text/csv" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  if (USE_MOCK) return mockFetch(method, url, { headers, body: payload });
  return fetch(`${API_URL}${url}`, { method, headers, body: payload });
}

let refreshing = null;

function refreshTokens() {
  const { refreshToken } = session.get();
  if (!refreshToken) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = send("POST", "/auth/refresh-token", { body: { refreshToken } })
      .then(async (response) => {
        if (!response.ok) return false;
        const json = await response.json();
        const current = session.get();
        if (!json?.data?.accessToken || !current.user) return false;
        session.set({ ...current, accessToken: json.data.accessToken, refreshToken: json.data.refreshToken || refreshToken });
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

const AUTH_PATHS = ["/auth/login", "/auth/refresh-token", "/auth/forgot-password", "/auth/reset-password"];

// Returns the JSON envelope { success, statusCode, message, data, meta }.
// With raw: true it returns the Response itself, for the CSV download.
export async function request(method, path, { query, body, raw = false } = {}) {
  let response = await send(method, path, { query, body, token: session.get().accessToken });

  if (response.status === 401 && !AUTH_PATHS.includes(path)) {
    if (await refreshTokens()) {
      response = await send(method, path, { query, body, token: session.get().accessToken });
    }
    if (response.status === 401) {
      session.set(null);
      unauthorizedHandler();
    }
  }

  if (raw && response.ok) return response;

  let json = null;
  try {
    json = await response.json();
  } catch {
    /* not JSON */
  }
  if (!response.ok || json?.success === false) {
    throw new ApiError(response.status, json?.message || `Request failed (${response.status})`, json?.errors);
  }
  return json || { success: true, statusCode: response.status, message: "", data: null };
}
