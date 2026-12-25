import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

export type CameraState = "starting" | "active" | "denied" | "unavailable" | "insecure";

const SCAN_EVERY_MS = 180;
const DETECTED_FOR_MS = 1200;
const MAX_SCAN_WIDTH = 480;

/** Read a QR from pixels. Shared by the camera loop and "Read QR from photo". */
function decode(source: CanvasImageSource, w: number, h: number, canvas: HTMLCanvasElement, thorough = false) {
  const scale = Math.min(1, MAX_SCAN_WIDTH / w);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: thorough ? "attemptBoth" : "dontInvert" })?.data ?? null;
}

/** Decode a QR from an uploaded image file. Resolves null when none is found. */
export async function decodeQrFile(file: File): Promise<string | null> {
  const bmp = await createImageBitmap(file);
  try {
    return decode(bmp, bmp.width, bmp.height, document.createElement("canvas"), true);
  } finally {
    bmp.close();
  }
}

/**
 * Live camera QR reader (jsQR, the same decoder the old UI used).
 * Calls onCode for every frame with a QR; the page decides what is new.
 * Camera needs a secure context: https, or localhost / 127.0.0.1 during development.
 */
export function useQrCamera(onCode: (text: string) => void) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const lastSeen = useRef(0);

  const [state, setState] = useState<CameraState>("starting");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [detected, setDetected] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(
    async (id?: string) => {
      stop();
      if (!window.isSecureContext) return setState("insecure");
      if (!navigator.mediaDevices?.getUserMedia) return setState("unavailable");
      setState("starting");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: id ? { deviceId: { exact: id } } : { facingMode: { ideal: "environment" } },
        });
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setDeviceId(stream.getVideoTracks()[0]?.getSettings().deviceId ?? null);
        // Labels are only readable after permission is granted.
        const all = await navigator.mediaDevices.enumerateDevices();
        setDevices(all.filter((d) => d.kind === "videoinput"));
        setState("active");
      } catch (e) {
        const name = (e as DOMException)?.name;
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
      }
    },
    [stop],
  );

  // Start on mount, stop on unmount (turns the camera light off when leaving the page).
  useEffect(() => {
    void start();
    return stop;
  }, [start, stop]);

  // Scan loop.
  useEffect(() => {
    if (state !== "active") return;
    canvasRef.current ??= document.createElement("canvas");
    const t = setInterval(() => {
      const v = videoRef.current;
      if (v && v.readyState >= 2 && v.videoWidth) {
        const text = decode(v, v.videoWidth, v.videoHeight, canvasRef.current!);
        if (text) {
          lastSeen.current = Date.now();
          onCodeRef.current(text);
        }
      }
      setDetected(Date.now() - lastSeen.current < DETECTED_FOR_MS);
    }, SCAN_EVERY_MS);
    return () => clearInterval(t);
  }, [state]);

  /** Next camera in the list (front ↔ back on phones, or the next USB camera). */
  const switchCamera = useCallback(() => {
    if (devices.length < 2) return;
    const i = devices.findIndex((d) => d.deviceId === deviceId);
    void start(devices[(i + 1) % devices.length]!.deviceId);
  }, [devices, deviceId, start]);

  const current = devices.find((d) => d.deviceId === deviceId);
  const index = devices.indexOf(current!);
  const label = current?.label || (index >= 0 ? `Camera ${index + 1}` : "Camera");

  return { videoRef, state, detected, devices, label, switchCamera, retry: () => void start() };
}
