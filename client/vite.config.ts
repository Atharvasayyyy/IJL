import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

/**
 * API requests go to the backend in ../backend (`npm run dev` there = sample data on port 4178).
 * Set BACKEND in client/.env (see .env.example) or in the shell to use another address,
 * e.g. BACKEND=http://127.0.0.1:4179 for the real-data server (`npm start` there).
 */
function backendProxy(BACKEND: string): ProxyOptions {
  return {
    target: BACKEND,
    // The backend only accepts Host "127.0.0.1:<port>" / "localhost:<port>".
    changeOrigin: true,
    configure(proxy) {
      // The backend rejects POSTs whose Origin is not its own address.
      proxy.on("proxyReq", (proxyReq) => {
        proxyReq.setHeader("origin", BACKEND);
      });
    },
    // "/login" is also a page in this app. A browser navigation (HTML request)
    // must get the React app, not the backend's JSON.
    bypass(req) {
      if (req.method === "GET" && req.headers.accept?.includes("text/html"))
        return "/index.html";
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const BACKEND = env.BACKEND || "http://127.0.0.1:4178";
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      port: 5173,
      proxy: {
        // Exact path segments only, so e.g. "/planning" would not be proxied.
        "^/(login|logout|desk|photo|qr|plan|estimate|action)(/.*)?$": backendProxy(BACKEND),
      },
    },
  };
});
