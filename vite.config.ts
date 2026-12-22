import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  base: "/TAX-PLAN/",
  plugins: [react(), tailwindcss()],
  build: { sourcemap: false },
});
