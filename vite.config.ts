import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const soilProxyTarget = process.env.SOIL_PROXY_URL || "http://127.0.0.1:8788";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Same-origin soil stats proxy (Pages Function in prod; tools/soil-dev-proxy.mjs in local).
      "/api/soil": {
        target: soilProxyTarget,
        changeOrigin: true,
      },
    },
  },
});
