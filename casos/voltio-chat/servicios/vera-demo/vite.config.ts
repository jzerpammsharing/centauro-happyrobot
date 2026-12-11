import { defineConfig } from "vite";
// Web en hr/web; compila a hr/dist, que sirve server/index.mjs. En desarrollo, /api va al servidor (8787).
export default defineConfig({
  root: "web",
  build: { outDir: "../dist", emptyOutDir: true },
  server: { port: 5184, strictPort: true, proxy: { "/api": "http://localhost:8787" } },
});
