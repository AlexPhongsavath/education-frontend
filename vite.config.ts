import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev: the site on :5174 proxies the API to the Bun backend on :3400 (education-backend: bun run dev).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: true, // phones on the same Wi-Fi can open it, for QR attendance testing
    // Forward the browser's host so <slug>.localhost:5174 reaches that school (like worker/index.js in production).
    proxy: {
      "/api": {
        target: "http://localhost:3400",
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq, req) => {
            if (req.headers.host) proxyReq.setHeader("x-forwarded-host", req.headers.host);
          });
        },
      },
    },
  },
});
