import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const servidor = "http://localhost:3000";

export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist" },
  server: {
    // Aberto para a rede: os celulares no mesmo wifi entram pelo IP do notebook mais a porta.
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/socket.io": { target: servidor, ws: true },
      "/api": servidor,
      "/fotos": servidor,
      "/quiz-imagens": servidor,
      "/saude": servidor,
    },
  },
  test: {
    include: ["servidor/**/*.test.ts", "web/**/*.test.ts"],
  },
});
