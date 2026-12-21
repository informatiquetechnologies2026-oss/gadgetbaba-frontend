// VITE_API_URL is the backend origin, for example https://api.gadgetbaba.com.
// When it is empty the panel talks to the in-browser mock in ./mock instead.
export const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
export const API_PREFIX = "/api/v1";
export const USE_MOCK = !API_URL;
