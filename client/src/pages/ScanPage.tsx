import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Camera,
  PackageOpen,
  CircleCheck,
  CameraOff,
  ExternalLink,
  PackageCheck,
  ImageUp,
  LoaderCircle,
  RefreshCw,
  ScanQrCode,
  SearchX,
  SwitchCamera,
  Undo2,
  Video,
} from "lucide-react";
import { useSession } from "@/auth/useSession";
import { StagePill, StatusBadge, useToast } from "@/components/ui";
import { OrderActionDialog } from "@/components/orders/OrderActionDialog";
import { DesignPhoto, MorePhotos } from "@/components/orders/DesignPhoto";
import type { MoveOp, MoveOrderInput } from "@/api";
import { fullOrder, undoIssue } from "@/data/moves";
import { useOrderLink } from "@/hooks/useOrderLink";
import { decodeQrFile, useQrCamera, type CameraState } from "@/hooks/useQrCamera";
import { cn } from "@/lib/cn";
import { formatDmy, formatTouch, formatWeight } from "@/lib/format";
import type { StageName } from "@/mocks/newOrder";
import {
  findScannedOrder,
  looksLikeOrder,
  nextAction,
  parseScan,
  type ScannedOrder,
} from "@/mocks/scan";

/*
 * Scan QR — Stitch design "Scan QR — IJPL Order Tracking CRM".
 * The camera and QR reading are real (jsQR). Live mode moves and delivers orders on the server
 * (src/data/writes.ts); mock mode changes the sample lists (src/mocks/scan.ts). Also works
 * without a camera: type the number, use a USB scanner (it types "JW:JW24001" + Enter into
 * the box), or read a QR from a photo.
 */

type Result =
  | { kind: "idle" }
  | { kind: "found"; scan: ScannedOrder }
  | { kind: "missing"; no: string }
  | { kind: "delivered"; no: string; proof: string }
  | { kind: "foreign"; text: string };

interface Moved {
  kind: "issue" | "receive";
  no: string;
  from: StageName;
  to: StageName;
}

/** A QR that stays in view is shown again only after leaving the frame this long. */
const REPEAT_AFTER_MS = 3000;

const CHIP = "inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs text-label-sm";

function CameraChip({ state }: { state: CameraState }) {
  if (state === "active")
    return (
      <span className={cn(CHIP, "bg-success-container text-on-success-container")}>
        <Video className="size-4" aria-hidden /> Camera Active
      </span>
    );
  if (state === "starting")
    return (
      <span className={cn(CHIP, "bg-neutral-container text-on-neutral-container")}>
        <LoaderCircle className="size-4 animate-spin" aria-hidden /> Starting Camera
      </span>
    );
  return (
    <span className={cn(CHIP, "bg-error-container text-on-error-container")}>
      <CameraOff className="size-4" aria-hidden /> Camera Off
    </span>
  );
}

const CAMERA_HELP: Record<Exclude<CameraState, "active" | "starting">, string> = {
  denied: "Camera permission was blocked. Allow the camera for this site in the browser's address bar, then try again.",
  unavailable: "No camera was found. Connect a camera, or type the order number below.",
  insecure: "The camera only works over https (or on this computer at localhost). Type the order number below.",
};

export function ScanPage() {
  const { can } = useSession();
  const { open: openOrder } = useOrderLink();
  const [result, setResult] = useState<Result>({ kind: "idle" });
  const [lastScan, setLastScan] = useState<string | null>(null);
  const [moved, setMoved] = useState<Moved | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const [typed, setTyped] = useState("");
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraSeen = useRef({ text: "", at: 0 });

  /** Show a scanned, typed or photographed code. */
  const show = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setMoved(null);
    if (!looksLikeOrder(text)) return setResult({ kind: "foreign", text });
    const no = parseScan(text);
    setLastScan(no);
    navigator.vibrate?.(40);
    // ORDERS holds the open orders (live mode: from /desk).
    const scan = findScannedOrder(no);
    setResult(scan ? { kind: "found", scan } : { kind: "missing", no });
  }, []);

  /**
   * The camera reports the same QR every frame while the card is in view. Show it once, and
   * again only after it has been out of view for a moment, so a card left on the bench does
   * not override a number typed by hand.
   */
  const onCamera = useCallback(
    (text: string) => {
      const now = Date.now();
      const same = cameraSeen.current.text === text && now - cameraSeen.current.at < REPEAT_AFTER_MS;
      cameraSeen.current = { text, at: now };
      if (!same) show(text);
    },
    [show],
  );

  const camera = useQrCamera(onCamera);

  // Phones and tablets show the order under the camera: bring it into view after each scan.
  const resultBox = useRef<HTMLElement>(null);
  useEffect(() => {
    if (result.kind === "idle" || window.matchMedia("(min-width: 1024px)").matches) return;
    resultBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  /** Back to the camera for the next card. */
  const scanAnother = () => {
    setResult({ kind: "idle" });
    setMoved(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    show(typed);
    setTyped("");
  };

  const readPhoto = async (file: File | undefined) => {
    if (!file) return;
    setFileError("");
    setReading(true);
    try {
      const text = await decodeQrFile(file);
      if (text) show(text);
      else setFileError("No QR code found in that photo. Try a sharper, closer photo of the job card.");
    } catch {
      setFileError("That file could not be read as an image.");
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const scan = result.kind === "found" ? result.scan : null;
  const action = scan ? nextAction(scan) : null;
  // Deliver needs Admin/Counter; issue and receive need any role that can move orders.
  const allowed = action?.kind === "deliver" ? can("deliver") : can("move");
  const notAllowed = action?.kind === "deliver" ? "Ready to collect. Only Admin or Counter users can mark it delivered." : "Only Admin, Counter or Workshop users can move orders.";
  const [dialog, setDialog] = useState<MoveOp | null>(null);

  /** Re-read the order after a change (a fresh object, so React re-renders). */
  const refresh = (no: string) => {
    const fresh = findScannedOrder(no);
    setResult(fresh ? { kind: "found", scan: { ...fresh, order: { ...fresh.order } } } : { kind: "missing", no });
  };

  /** The one next step opens the same modal as the Order Detail drawer. */
  const openDialog = () => {
    if (!scan || !action) return;
    if (action.kind === "issue" || action.kind === "receive" || action.kind === "deliver") setDialog(action.kind);
  };

  const afterMove = (op: MoveOp, input: MoveOrderInput) => {
    if (!scan || !action) return;
    if (op === "deliver") {
      setMoved(null);
      return setResult({ kind: "delivered", no: input.no, proof: input.reason ?? "" });
    }
    setMoved(
      action.kind === "issue"
        ? { kind: "issue", no: input.no, from: action.from, to: action.to }
        : { kind: "receive", no: input.no, from: scan.order.stage, to: scan.order.stage },
    );
    refresh(input.no);
  };

  /** Undo an Issue: back to the stage it left (receive + rework + receive). */
  const undo = async () => {
    if (!moved || moved.kind !== "issue" || !scan || busy) return;
    setBusy(true);
    try {
      await undoIssue(moved.no, moved.from);
    } catch (e) {
      toast.error(e);
      return;
    } finally {
      setBusy(false);
    }
    setMoved(null);
    refresh(moved.no);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Scan Job Card QR</h1>
          <p className="text-body-md text-on-surface-variant">
            Hold the job card QR inside the gold frame, then issue or receive the order.
          </p>
        </div>
        <CameraChip state={camera.state} />
      </div>

      {/* Phones and tablets: camera, then the scanned order, then typing. Computers: order on the right. */}
      <div className="grid grid-cols-1 items-start gap-gutter-lg sm:gap-gutter-xl lg:grid-cols-12">
          <section
            aria-label="Camera QR Scanner"
            className="order-1 flex flex-col items-center justify-between gap-gutter-md rounded-xl bg-primary p-gutter-md shadow-[0_2px_10px_rgba(30,42,68,0.12)] sm:gap-gutter-lg sm:p-gutter-xl lg:col-span-7 lg:row-start-1 lg:min-h-[460px]"
          >
            <div className="flex w-full flex-wrap items-center justify-between gap-gutter-sm">
              <span className="min-w-0 truncate text-label-md text-primary-container">Workshop Bench Scanner • {camera.label}</span>
              {camera.state === "active" && (
                <span
                  role="status"
                  className={cn(
                    "rounded-full px-gutter-sm py-gutter-xs text-label-sm",
                    camera.detected ? "bg-success-container text-on-success-container" : "bg-on-primary/10 text-primary-container",
                  )}
                >
                  {camera.detected ? "QR Detected" : "Searching…"}
                </span>
              )}
            </div>

            {/* Gold viewfinder: the camera picture fills the frame */}
            <div className="relative flex aspect-square w-full max-w-72 items-center justify-center overflow-hidden rounded-xl border-4 border-accent bg-on-primary/5 lg:max-w-64">
              <video
                ref={camera.videoRef}
                muted
                playsInline
                aria-label="Camera preview"
                className={cn("absolute inset-0 size-full object-cover", camera.state !== "active" && "invisible")}
              />
              {camera.state === "active" && (
                <div
                  aria-hidden
                  className="absolute right-3 left-3 h-0.5 bg-accent shadow-[0_0_8px_#C9A227] motion-safe:animate-[scan-beam_2.4s_ease-in-out_infinite] motion-reduce:top-1/2"
                />
              )}
              {camera.state === "starting" && <LoaderCircle className="size-10 animate-spin text-primary-container" aria-hidden />}
              {camera.state !== "active" && camera.state !== "starting" && (
                <div className="flex flex-col items-center gap-gutter-sm p-gutter-lg text-center text-primary-container">
                  <CameraOff className="size-10" aria-hidden />
                  <p className="text-label-md">{CAMERA_HELP[camera.state]}</p>
                  {camera.state !== "insecure" && (
                    <button
                      type="button"
                      onClick={camera.retry}
                      className="mt-gutter-xs inline-flex h-9 items-center gap-gutter-xs rounded-lg border border-on-primary/25 px-gutter-md text-label-md text-on-primary hover:bg-on-primary/10"
                    >
                      <RefreshCw className="size-4" aria-hidden /> Try again
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex w-full flex-wrap items-center justify-between gap-gutter-md border-t border-on-primary/15 pt-gutter-sm">
              <span className="font-mono text-mono-md text-on-primary tabular-nums">Last Scan: {lastScan ?? "—"}</span>
              <button
                type="button"
                onClick={camera.switchCamera}
                disabled={camera.devices.length < 2}
                title={camera.devices.length < 2 ? "Only one camera found" : "Use the next camera"}
                className="inline-flex h-11 items-center gap-gutter-xs rounded-lg border border-on-primary/25 px-gutter-md text-on-primary transition-colors duration-100 hover:bg-on-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SwitchCamera className="size-[18px]" aria-hidden />
                <span className="text-label-md">Switch Camera</span>
              </button>
            </div>
          </section>

          {/* Without a camera: type, USB scanner, or a photo of the QR */}
          <form onSubmit={submitTyped} className="flex flex-col gap-gutter-sm rounded-xl bg-surface p-gutter-md shadow-[0_2px_10px_rgba(30,42,68,0.06)] sm:p-gutter-lg order-3 lg:order-none lg:col-span-7 lg:row-start-2">
            <label htmlFor="scan-code" className="text-label-md text-on-surface">
              No camera? Type the order number or use a USB scanner
            </label>
            <div className="flex flex-wrap gap-gutter-sm">
              <input
                id="scan-code"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                // Phones: no keyboard popping up over the camera.
              autoFocus={window.matchMedia("(min-width: 1024px)").matches}
              inputMode="text"
              enterKeyHint="search"
                placeholder="JW24001"
                className="h-12 min-w-0 basis-full rounded-lg border sm:basis-auto sm:flex-1 border-outline-variant bg-surface-container-low px-gutter-md font-mono text-body-md text-on-surface uppercase placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none"
              />
              <button type="submit" className="h-12 flex-1 rounded-lg bg-primary px-gutter-lg text-label-lg text-on-primary hover:opacity-95 sm:flex-none">
                Find
              </button>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={reading}
                className="inline-flex h-12 flex-1 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md sm:flex-none text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60"
              >
                {reading ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : <ImageUp className="size-[18px]" aria-hidden />}
                Read QR from photo
              </button>
              <input ref={fileInput} type="file" accept="image/*" className="hidden" aria-label="QR photo" onChange={(e) => readPhoto(e.target.files?.[0])} />
            </div>
            {fileError && (
              <p role="alert" className="text-label-sm text-error-text">
                {fileError}
              </p>
            )}
          </form>

        {/* Scanned order (second on phones, so it shows right under the camera) */}
        <section
          ref={resultBox}
          aria-label="Scanned Order Summary"
          aria-live="polite"
          className="order-2 flex scroll-mt-36 flex-col gap-gutter-md rounded-xl bg-surface p-gutter-md shadow-[0_2px_10px_rgba(30,42,68,0.06)] sm:gap-gutter-lg sm:p-gutter-xl lg:order-none lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1"
        >
          {result.kind === "idle" && (
            <div className="flex min-h-[180px] lg:min-h-[300px] flex-col items-center justify-center gap-gutter-sm text-center text-on-surface-variant">
              <ScanQrCode className="size-12 text-outline" aria-hidden />
              <p className="text-title-md text-on-surface">Waiting for a job card</p>
              <p className="max-w-xs text-body-md">Show the QR on an A5 job card to the camera. The order appears here.</p>
            </div>
          )}

          {result.kind === "missing" && (
            <div className="flex min-h-[180px] lg:min-h-[300px] flex-col items-center justify-center gap-gutter-sm text-center">
              <SearchX className="size-12 text-error" aria-hidden />
              <p className="text-title-md text-on-surface">
                Order <span className="font-mono">{result.no}</span> not found
              </p>
              <p className="max-w-xs text-body-md text-on-surface-variant">Check the number on the job card, or scan it again.</p>
            </div>
          )}

          {result.kind === "delivered" && (
            <div role="status" className="flex min-h-[180px] lg:min-h-[300px] flex-col items-center justify-center gap-gutter-sm text-center">
              <CircleCheck className="size-12 text-success-text" aria-hidden />
              <p className="text-title-md text-on-surface">
                Order <span className="font-mono">{result.no}</span> delivered
              </p>
              <p className="max-w-xs text-body-md break-words text-on-surface-variant">Proof: {result.proof}</p>
            </div>
          )}

          {result.kind === "foreign" && (
            <div className="flex min-h-[180px] lg:min-h-[300px] flex-col items-center justify-center gap-gutter-sm text-center">
              <SearchX className="size-12 text-warning" aria-hidden />
              <p className="text-title-md text-on-surface">This QR is not an IJPL job card</p>
              <p className="max-w-xs text-body-md break-all text-on-surface-variant">It reads: “{result.text.slice(0, 80)}”</p>
            </div>
          )}

          {scan && (
            <>
              <header className="flex items-center justify-between gap-gutter-md border-b border-outline-variant pb-gutter-md">
                <div className="flex flex-col">
                  <span className="text-label-sm tracking-wider text-on-surface-variant uppercase">Scanned Order</span>
                  <span className="font-mono text-headline-lg-mobile text-on-surface tabular-nums sm:text-headline-lg">{scan.order.no}</span>
                </div>
                <StatusBadge status={scan.order.status} />
              </header>

              {/* Phones: big photo on top (tap for full screen). Larger screens: photo beside the details. */}
              <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center">
                <DesignPhoto src={scan.photo} orderNo={scan.order.no} className="aspect-[4/3] w-full shrink-0 sm:aspect-square sm:w-36" />
                <div className="flex min-w-0 flex-col gap-gutter-xs">
                  <span className="text-title-lg break-words text-on-surface">{scan.order.customer}</span>
                  <span className="text-body-md text-on-surface-variant">{scan.typeLabel}</span>
                  <span className="text-label-md text-on-surface tabular-nums">
                    {formatWeight(scan.weightMg)} • {formatTouch(scan.order.touch)}
                  </span>
                </div>
              </div>
              <MorePhotos photos={scan.photos} orderNo={scan.order.no} />

              <div className="grid grid-cols-2 gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="text-label-sm text-on-surface-variant">{scan.inTransit ? "In Transit To" : "Current Stage"}</span>
                  <div>
                    <StagePill stage={scan.order.stage} />
                  </div>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="text-label-sm text-on-surface-variant">Delivery Date</span>
                  <span className="text-title-md text-on-surface tabular-nums">{formatDmy(scan.order.due)}</span>
                </div>
              </div>

              {moved && moved.no === scan.order.no && (
                <div role="status" className="flex items-center justify-center gap-gutter-sm rounded-lg bg-success-container p-gutter-sm text-center text-label-md text-on-success-container">
                  <span>
                    {moved.kind === "issue" ? `Order ${moved.no} issued to ${moved.to}.` : `Order ${moved.no} received at ${moved.to}.`}
                  </span>
                  {/* Undo sends it back with "rework", which only Workshop and Admin may log. */}
                  {moved.kind === "issue" && can("rework") && (
                    <button type="button" onClick={undo} disabled={busy} className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline disabled:opacity-60">
                      <Undo2 className="size-3.5" aria-hidden /> Undo
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-gutter-md pt-gutter-xs">
                {action?.kind === "issue" || action?.kind === "receive" || action?.kind === "deliver" ? (
                  <button
                    type="button"
                    onClick={openDialog}
                    disabled={!allowed || busy}
                    aria-busy={busy}
                    title={allowed ? undefined : notAllowed}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-gutter-xs rounded-lg bg-accent px-gutter-lg py-gutter-xs text-center text-on-accent shadow-sm transition-colors duration-100 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {action.kind === "issue" ? (
                      <>
                        <span className="text-label-lg">
                          Issue to {action.to} ({action.from} → {action.to})
                        </span>
                        <ArrowRight className="size-5" aria-hidden />
                      </>
                    ) : action.kind === "receive" ? (
                      <>
                        <PackageOpen className="size-5" aria-hidden />
                        <span className="text-label-lg">Receive at {action.at}</span>
                      </>
                    ) : (
                      <>
                        <PackageCheck className="size-5" aria-hidden />
                        <span className="text-label-lg">Mark Delivered</span>
                      </>
                    )}
                  </button>
                ) : action?.kind === "hold" ? (
                  <p className="rounded-lg border border-warning bg-warning-container p-gutter-sm text-center text-label-md text-on-warning-container">
                    On hold: {action.reason}. Resume the order before moving it.
                  </p>
                ) : (
                  <p className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm text-center text-label-md text-on-surface-variant">
                    No next stage for this order.
                  </p>
                )}
                {!allowed && action && action.kind !== "hold" && action.kind !== "none" && <p className="text-center text-label-sm text-on-surface-variant">{notAllowed}</p>}

                <div className="grid grid-cols-2 gap-gutter-sm lg:flex lg:justify-center">
                  <button
                    type="button"
                    onClick={() => openOrder(scan.order.no)}
                    className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant text-label-md text-primary hover:bg-surface-container-low lg:h-auto lg:border-0 lg:py-gutter-xs lg:hover:bg-transparent lg:hover:underline"
                  >
                    <span>View full order</span>
                    <ExternalLink className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={scanAnother}
                    className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low lg:hidden"
                  >
                    <ScanQrCode className="size-4" aria-hidden />
                    <span>Scan next</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <OrderActionDialog order={scan && dialog ? fullOrder(scan.order.no) : null} op={dialog} onClose={() => setDialog(null)} onDone={afterMove} />

      {camera.state === "active" && (
        <p className="flex items-center gap-gutter-xs text-label-sm text-on-surface-variant">
          <Camera className="size-4" aria-hidden /> The camera turns off when you leave this page.
        </p>
      )}
    </div>
  );
}
