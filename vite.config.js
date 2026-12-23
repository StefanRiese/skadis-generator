import { defineConfig } from "vite";
import { generatorConfig } from "3d-generator/vite";

export default defineConfig(generatorConfig({
  worker: { format: "es" },
  optimizeDeps: { exclude: ["replicad-opencascadejs"] },
  build: { chunkSizeWarningLimit: 2000, rollupOptions: { input: ["index.html", "board.html"] } },
}));
