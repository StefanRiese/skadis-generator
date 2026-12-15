import { defineConfig } from "vite";

export default defineConfig({
  // relative paths: works on https://<user>.github.io/<repo>/ and locally
  base: "./",
  worker: { format: "es" },
  optimizeDeps: { exclude: ["replicad-opencascadejs"] },
  build: { target: "es2022", chunkSizeWarningLimit: 2000 },
});
