import { useMemo } from "react";
import QRCode from "qrcode";

/**
 * Order QR code, drawn as SVG (sharp in print, black on white).
 * Same content as the old backend's /qr/<no> image: "JW:<orderNo>", so existing
 * scanners and the Scan QR box both read it.
 * TODO: new backend — keep the same payload, or switch to qrUrl(no) if the server must sign it.
 */
export function OrderQr({ no, className, margin = 2 }: { no: string; className?: string; margin?: number }) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create("JW:" + no, { errorCorrectionLevel: "M" });
    const n = modules.size;
    let d = "";
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) if (modules.get(x, y)) d += `M${x + margin} ${y + margin}h1v1h-1z`;
    return { size: n + margin * 2, path: d };
  }, [no, margin]);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={`QR code for order ${no}`} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#FFFFFF" />
      <path d={path} fill="#000000" />
    </svg>
  );
}
