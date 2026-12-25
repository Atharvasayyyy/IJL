import { defineConfig, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// The old backend (indian-jewelcast-oms, `npm run demo`).
// Override with OLD_BACKEND=http://127.0.0.1:4179 to use a non-demo server (`npm start`).
const BACKEND = process.env.OLD_BACKEND || "http://127.0.0.1:4178";

const oldBackend: ProxyOptions = {
  target: BACKEND,
  // Old server only accepts Host "127.0.0.1:4178" / "localhost:4178".
  changeOrigin: true,
  configure(proxy) {
    // Old server rejects POSTs whose Origin is not its own address.
    proxy.on("proxyReq", (proxyReq) => {
      proxyReq.setHeader("origin", BACKEND);
    });
  },
  // "/login" is also a page in this app. A browser navigation (HTML request)
  // must get the React app, not the old server's JSON.
  bypass(req) {
    if (req.method === "GET" && req.headers.accept?.includes("text/html"))
      return "/index.html";
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      // Exact path segments only, so e.g. "/planning" would not be proxied.
      "^/(login|logout|desk|photo|qr|plan|estimate|action)(/.*)?$": oldBackend,
    },
  },
});
