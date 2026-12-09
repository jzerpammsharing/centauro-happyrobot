// Compila el módulo de voz a ../public/voz.js (un solo fichero ESM que el widget importa al pulsar «Hablar con Vera»).
import { defineConfig } from "vite";
export default defineConfig({
  build: {
    outDir: "../public",
    emptyOutDir: false,
    copyPublicDir: false,
    target: "es2020",
    sourcemap: false,
    minify: true,
    lib: { entry: "src/index.ts", formats: ["es"], fileName: () => "voz.js" },
    rollupOptions: { output: { codeSplitting: false, minify: true } },
  },
});
