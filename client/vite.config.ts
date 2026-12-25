import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { fileURLToPath, URL } from "node:url";
import http from "node:http";
import type { Socket } from "node:net";

/**
 * Lets the https dev server also answer plain http on the same port, so both
 * http://localhost:5173 and https://localhost:5173 open the app.
 * - On this computer (localhost / 127.0.0.1) plain http is served as is: browsers treat
 *   localhost as secure, so the camera and crypto.randomUUID still work.
 * - From another device (a phone on the Wi-Fi) plain http is redirected to https,
 *   because phones need https for the camera and saves.
 * Without this, http://localhost:5173 shows "localhost didn't send any data".
 */
function httpAndHttps(): Plugin {
  return {
    name: "ijpl-http-and-https",
    configureServer(server) {
      const secure = server.httpServer;
      if (!secure) return;
      const plain = http.createServer((req, res) => {
        const host = req.headers.host ?? "";
        if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) {
          secure.emit("request", req, res);
          return;
        }
        res.writeHead(307, { location: `https://${host}${req.url ?? "/"}` });
        res.end();
      });
      plain.on("upgrade", (...args) => secure.emit("upgrade", ...args));
      // Look at the first byte of each new connection: 0x16 starts a TLS handshake (https).
      const tlsListeners = secure.listeners("connection") as ((s: Socket) => void)[];
      secure.removeAllListeners("connection");
      secure.on("connection", (socket: Socket) => {
        socket.once("readable", () => {
          const first = socket.read(1) as Buffer | null;
          if (!first) return void socket.destroy();
          socket.unshift(first);
          if (first[0] === 0x16) for (const fn of tlsListeners) fn.call(secure, socket);
          else plain.emit("connection", socket);
        });
      });
    },
  };
}

/**
 * API requests go to the backend in ../backend (`npm run dev` there = sample data on port 4178).
 * Set BACKEND in client/.env (see .env.example) or in the shell to use another address,
 * e.g. BACKEND=http://127.0.0.1:4179 for the real-data server (`npm start` there).
 *
 * The dev server uses https (a self-signed certificate from @vitejs/plugin-basic-ssl) and listens
 * on the local network (`host: true`), so a phone on the same Wi-Fi can open it. Phones need https
 * for the camera (Scan QR) and for crypto.randomUUID (used by every save).
 * On this computer plain http://localhost:5173 works too (see httpAndHttps below).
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
    plugins: [react(), tailwindcss(), basicSsl(), httpAndHttps()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      port: 5173,
      // Also reachable from other devices on the network: https://<this-PC-ip>:5173
      host: true,
      proxy: {
        // Exact path segments only, so e.g. "/planning" would not be proxied.
        "^/(login|logout|desk|photo|qr|plan|estimate|action)(/.*)?$": backendProxy(BACKEND),
      },
    },
  };
});
