import { useState } from "react";
import { createPortal } from "react-dom";
import { ImageOff, LoaderCircle, Maximize2, RefreshCw, X } from "lucide-react";
import { useOverlay } from "@/components/ui/overlay";
import { cn } from "@/lib/cn";

/**
 * An order's design photo, made for phones and tablets: shows a loader while it downloads, a
 * "could not load" panel with Retry if the download fails (slow or dropped mobile data), and
 * opens full screen when tapped (pinch to zoom works there).
 */
export function DesignPhoto({ src, orderNo, className }: { src: string | null; orderNo: string; className?: string }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [full, setFull] = useState(false);
  const [shownSrc, setShownSrc] = useState(src);

  // A different order: start again.
  if (src !== shownSrc) {
    setShownSrc(src);
    setState("loading");
    setAttempt(0);
  }

  const box =
    "relative flex size-full items-center justify-center overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low";

  if (!src)
    return (
      <div className={cn(box, "border-dashed text-outline", className)} title="No design photo">
        <div className="flex flex-col items-center gap-gutter-xs text-center">
          <ImageOff className="size-7" aria-hidden />
          <span className="text-label-sm">No design photo</span>
        </div>
      </div>
    );

  // A retry asks the server again instead of reusing the failed reply.
  const url = attempt ? `${src}${src.includes("?") ? "&" : "?"}try=${attempt}` : src;

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => state === "ready" && setFull(true)}
        aria-label={`Open the design photo of ${orderNo} full screen`}
        disabled={state !== "ready"}
        className={cn(box, "group enabled:cursor-zoom-in")}
      >
        <img
          key={url}
          src={url}
          alt={`Design photo for ${orderNo}`}
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
          className={cn("size-full object-contain", state !== "ready" && "invisible")}
        />
        {state === "loading" && <LoaderCircle className="absolute size-7 animate-spin text-outline" aria-label="Loading photo" />}
        {state === "ready" && (
          <span className="absolute right-2 bottom-2 rounded-full bg-primary/70 p-1.5 text-on-primary" aria-hidden>
            <Maximize2 className="size-4" />
          </span>
        )}
      </button>
      {state === "failed" && (
        <div className={cn(box, "absolute inset-0 flex-col gap-gutter-xs p-gutter-sm text-center text-on-surface-variant")} role="alert">
          <ImageOff className="size-6" aria-hidden />
          <span className="text-label-sm">Photo could not load</span>
          <button
            type="button"
            onClick={() => {
              setState("loading");
              setAttempt((n) => n + 1);
            }}
            className="inline-flex h-9 items-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-md text-on-surface"
          >
            <RefreshCw className="size-4" aria-hidden /> Retry
          </button>
        </div>
      )}
      {full && <FullScreenPhoto src={url} orderNo={orderNo} onClose={() => setFull(false)} />}
    </div>
  );
}

function FullScreenPhoto({ src, orderNo, onClose }: { src: string; orderNo: string; onClose: () => void }) {
  useOverlay(true, onClose);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Design photo for ${orderNo}`} className="fixed inset-0 z-[60] flex flex-col bg-black/95">
      <div className="flex items-center justify-between px-gutter-md py-gutter-sm text-white">
        <span className="font-mono text-label-lg">{orderNo}</span>
        <button type="button" onClick={onClose} aria-label="Close photo" className="flex size-11 items-center justify-center rounded-full hover:bg-white/10">
          <X className="size-6" aria-hidden />
        </button>
      </div>
      {/* touch-action: pinch-zoom lets phones zoom into the design. */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-gutter-sm" style={{ touchAction: "pinch-zoom" }} onClick={onClose}>
        <img src={src} alt={`Design photo for ${orderNo}`} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
      </div>
    </div>,
    document.body,
  );
}

/** The extra design photos (2nd to 6th) as a row of small thumbnails; each opens full screen. */
export function MorePhotos({ photos, orderNo, className }: { photos: string[]; orderNo: string; className?: string }) {
  if (!photos.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-gutter-sm", className)} aria-label={`More design photos of ${orderNo}`}>
      {photos.map((src) => (
        <li key={src} className="size-16 sm:size-20">
          <DesignPhoto src={src} orderNo={orderNo} />
        </li>
      ))}
    </ul>
  );
}
