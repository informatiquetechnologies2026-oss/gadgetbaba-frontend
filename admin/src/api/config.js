// VITE_API_URL is the backend origin, for example https://informatiquetechnologies.com.
// "/" means the API is on the same domain as this page (the live setup).
// When it is empty the app talks to the in-browser mock in ./mock instead.
const RAW = (import.meta.env.VITE_API_URL || "").trim();
export const API_URL = RAW === "/" ? "" : RAW.replace(/\/+$/, "");
export const API_PREFIX = "/api/v1";
export const USE_MOCK = !RAW;
