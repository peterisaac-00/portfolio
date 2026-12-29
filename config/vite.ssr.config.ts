import path from "path";
import { fileURLToPath } from "url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, "../frontend");

/* Build-time SSR bundle used only to prerender the homepage markup.
   CSS is handled by the client build; this bundle is never deployed. */
export default defineConfig({
  root: frontendRoot,
  plugins: [react()],
  build: {
    ssr: "src/app/ssr-entry.tsx",
    outDir: path.resolve(__dirname, "../dist-ssr"),
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: {
      output: {
        entryFileNames: "ssr-entry.mjs",
        chunkFileNames: "chunks/[name]-[hash].mjs",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
