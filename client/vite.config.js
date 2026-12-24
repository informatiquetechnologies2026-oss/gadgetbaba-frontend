import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The live site serves all three apps from one domain: the shop at /client/, seller at /seller/, admin at /admin/.
// VITE_API_URL=/ means the API is on that same domain. For local work against the live API,
// set VITE_DEV_PROXY to the backend origin and the dev server forwards /api to it.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    base: "/client/",
    plugins: [react()],
    server: {
      port: 5173,
      proxy: env.VITE_DEV_PROXY ? { "/api": { target: env.VITE_DEV_PROXY, changeOrigin: true, secure: true } } : undefined,
    },
  };
});
