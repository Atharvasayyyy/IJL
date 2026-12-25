/**
 * GET /qr/<order no> → QR code PNG for the job card. The QR text is "JW:" + order number,
 * which the Scan QR page reads.
 */
import QRCode from "qrcode";
import type { Route } from "../../app/http.ts";

export const qrRoutes: Route[] = [
  {
    method: "GET",
    path: /^\/qr\/JW[0-9]+$/,
    async handle({ store, path, send }) {
      const order = await store.get(path.slice(4)); // throws "Order not found"
      send(await QRCode.toBuffer("JW:" + order.no, { width: 260, margin: 4 }), 200, "image/png");
    },
  },
];
