// The seller panel lives at /seller on the same domain. Set VITE_SELLER_URL at build
// time to point somewhere else. Locally it runs on its own dev server.
function sellerBase() {
  const configured = import.meta.env.VITE_SELLER_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const { protocol, hostname, origin } = window.location;
  if (import.meta.env.DEV && (hostname === "localhost" || hostname === "127.0.0.1")) return `${protocol}//${hostname}:5176/seller`;
  return `${origin}/seller`;
}

export const sellerRegisterUrl = `${sellerBase()}/register`;
export const sellerLoginUrl = `${sellerBase()}/login`;
