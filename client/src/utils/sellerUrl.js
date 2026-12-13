// Set VITE_SELLER_URL at build time to override. Otherwise the live site uses
// the "seller." subdomain of whatever domain it is served from.
function sellerBase() {
  const configured = import.meta.env.VITE_SELLER_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const { protocol, hostname } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") return "http://localhost:5176";
  return `${protocol}//seller.${hostname.replace(/^www\./, "")}`;
}

export const sellerRegisterUrl = `${sellerBase()}/register`;
export const sellerLoginUrl = `${sellerBase()}/login`;
