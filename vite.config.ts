import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev: the site on :5174 proxies the API to the Bun backend on :3400 (education-backend: bun run dev).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: true, // phones on the same Wi-Fi can open it, for QR attendance testing
    proxy: { "/api": "http://localhost:3400" },
  },
});
