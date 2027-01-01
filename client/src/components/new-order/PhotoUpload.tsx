import { useRef, useState, type DragEvent } from "react";
import { Camera, ImagePlus, LoaderCircle, Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { MAX_PHOTOS, PHOTO_ACCEPT, shrinkPhoto } from "@/lib/photos";

export interface Photo {
  name: string;
  /** data:image/jpeg;base64,… already made smaller (src/lib/photos.ts), the format the backend accepts */
  dataUrl: string;
}

/**
 * Design Photos: up to 6 per order. "Take Photo" opens the phone's camera; "Gallery" picks one or
 * more saved photos; the "+" tile adds more. Drag and drop works on a computer. The first photo is
 * the main one (job card, lists); every photo prints on the job card.
 */
export function PhotoUpload({
  value,
  onChange,
  error,
  errorId,
}: {
  value: Photo[];
  onChange: (p: Photo[]) => void;
  error?: string;
  errorId: string;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const room = MAX_PHOTOS - value.length;

  const take = async (files: File[]) => {
    if (!files.length) return;
    if (room <= 0) return setProblem(`An order can have up to ${MAX_PHOTOS} photos. Remove one to add another.`);
    const chosen = files.slice(0, room);
    setBusy(true);
    setProblem(files.length > room ? `Only ${MAX_PHOTOS} photos fit: the first ${room} were added.` : "");
    const added: Photo[] = [];
    for (const f of chosen) {
      try {
        added.push({ name: f.name || "Camera photo", dataUrl: await shrinkPhoto(f) });
      } catch (e) {
        setProblem(e instanceof Error ? e.message : "This photo could not be added.");
      }
    }
    setBusy(false);
    if (added.length) onChange([...value, ...added]);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    void take([...e.dataTransfer.files]);
  };

  const remove = (i: number) => {
    setProblem("");
    onChange(value.filter((_, j) => j !== i));
  };

  const message = problem || error;
  const btn =
    "inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-lg text-on-surface hover:bg-surface-container disabled:opacity-60";

  return (
    <div className="flex flex-col gap-gutter-xs">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col gap-gutter-md rounded-xl border-2 border-dashed bg-surface-container-low p-gutter-md sm:p-gutter-lg",
          drag ? "border-accent bg-accent-container/40" : message ? "border-error" : "border-outline",
        )}
      >
        {value.length > 0 && (
          <ul className="grid grid-cols-3 gap-gutter-sm sm:grid-cols-6" aria-label="Design photos">
            {value.map((p, i) => (
              <li key={i} className="relative aspect-square">
                <img
                  src={p.dataUrl}
                  alt={`Design photo ${i + 1}${i === 0 ? " (main)" : ""}`}
                  className="size-full rounded-lg border border-outline-variant bg-surface object-cover"
                />
                {i === 0 && (
                  <span className="absolute bottom-1 left-1 rounded bg-primary/90 px-1.5 py-0.5 text-[11px] font-medium text-on-primary">Main</span>
                )}
                <button
                  type="button"
                  onClick={() => remove(i)}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute -top-2 -right-2 flex size-8 items-center justify-center rounded-full border border-outline-variant bg-surface text-on-surface shadow hover:bg-error hover:text-on-primary"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
            {room > 0 && (
              <li className="aspect-square">
                <button
                  type="button"
                  onClick={() => gallery.current?.click()}
                  disabled={busy}
                  aria-label="Add more photos"
                  className="flex size-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-outline bg-surface text-on-surface-variant hover:border-primary hover:text-primary disabled:opacity-60"
                >
                  {busy ? <LoaderCircle className="size-6 animate-spin" aria-hidden /> : <Plus className="size-7" aria-hidden />}
                  <span className="text-label-sm">Add</span>
                </button>
              </li>
            )}
          </ul>
        )}

        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-gutter-md">
            {value.length === 0 && (
              <div className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface text-on-surface-variant">
                {busy ? <LoaderCircle className="size-6 animate-spin" aria-hidden /> : <ImagePlus className="size-6" aria-hidden />}
              </div>
            )}
            <div className="flex min-w-0 flex-col">
              <span className="text-body-md text-on-surface">
                {value.length === 0 ? "Take a photo of the design or choose from the gallery" : `${value.length} of ${MAX_PHOTOS} photos`}
              </span>
              <span className="text-label-sm text-on-surface-variant">
                Up to {MAX_PHOTOS} photos · all of them print on the job card
              </span>
            </div>
          </div>
          {room > 0 && (
            <div className="grid shrink-0 grid-cols-2 gap-gutter-sm sm:flex">
              <button type="button" onClick={() => camera.current?.click()} disabled={busy} aria-describedby={message ? errorId : undefined} className={btn}>
                <Camera className="size-[18px]" aria-hidden />
                Take Photo
              </button>
              <button type="button" onClick={() => gallery.current?.click()} disabled={busy} className={btn}>
                <ImagePlus className="size-[18px]" aria-hidden />
                Gallery
              </button>
            </div>
          )}
        </div>

        {/* capture="environment" opens the back camera on phones; on a computer it opens the file picker. */}
        <input
          ref={camera}
          type="file"
          accept={PHOTO_ACCEPT}
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void take([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <input
          ref={gallery}
          type="file"
          accept={PHOTO_ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void take([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>
      {message && (
        <span id={errorId} role="alert" className="text-label-sm text-error-text">
          {message}
        </span>
      )}
    </div>
  );
}
