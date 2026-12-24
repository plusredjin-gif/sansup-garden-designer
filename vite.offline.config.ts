import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/** Offline-only Vite config. Does not change the production `vite.config.ts` output. */
export default defineConfig({
  plugins: [
    react(),
    {
      name: "offline-rewrite-root-public-urls",
      generateBundle(_opts, bundle) {
        const reUrl = /url\(\s*(['"]?)\/(fonts|brand|landing|mascot|data)\//g;
        for (const item of Object.values(bundle)) {
          if (item.type === "asset" && typeof item.source === "string" && item.fileName.endsWith(".css")) {
            item.source = item.source.replace(reUrl, "url($1../$2/");
          }
        }
      },
      transformIndexHtml(html) {
        return html.replace(/(href|src)="\/(brand|fonts|landing|mascot|data|favicon)/g, '$1="./$2');
      },
    },
  ],
  base: "./",
  build: {
    outDir: path.resolve(rootDir, "../offline-package/web"),
    emptyOutDir: true,
    assetsDir: "assets",
  },
});
