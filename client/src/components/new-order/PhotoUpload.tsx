import { useRef, useState, type DragEvent } from "react";
import { ImagePlus } from "lucide-react";
import { cn } from "@/lib/cn";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX = 6_000_000; // same limit as the old app

export interface Photo {
  name: string;
  /** data:image/...;base64,... — the format the old backend accepts */
  dataUrl: string;
}

const read = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** Design Photo box: drag & drop or browse, preview, change. */
export function PhotoUpload({
  value,
  onChange,
  error,
  errorId,
}: {
  value: Photo | null;
  onChange: (p: Photo | null) => void;
  error?: string;
  errorId: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [problem, setProblem] = useState("");

  const take = async (file?: File) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setProblem("Use a JPEG, PNG or WebP photo.");
    if (file.size > MAX) return setProblem("Choose a photo below 6 MB.");
    setProblem("");
    onChange({ name: file.name, dataUrl: await read(file) });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    void take(e.dataTransfer.files[0]);
  };

  const message = problem || error;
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
          "flex flex-col items-start justify-between gap-gutter-lg rounded-xl border-2 border-dashed bg-surface-container-low p-gutter-lg sm:flex-row sm:items-center",
          drag ? "border-accent bg-accent-container/40" : message ? "border-error" : "border-outline",
        )}
      >
        <div className="flex min-w-0 items-center gap-gutter-lg">
          {value ? (
            <img src={value.dataUrl} alt="Design photo preview" className="h-20 w-28 shrink-0 rounded-lg border border-outline-variant object-cover" />
          ) : (
            <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface text-on-surface-variant">
              <ImagePlus className="size-7" aria-hidden />
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-gutter-xs">
            {value && <span className="truncate text-label-lg text-on-surface">{value.name}</span>}
            <span className="text-body-md text-on-surface-variant">
              {value ? "Drag and drop a new design photo here, or browse files" : "Drag and drop a design photo here, or browse files"}
            </span>
            {value ? (
              <span className="inline-flex items-center gap-gutter-xs self-start rounded-full bg-success-container px-gutter-sm py-gutter-xs text-label-sm text-on-success-container">
                Ready for job card
              </span>
            ) : (
              <span className="text-label-sm text-on-surface-variant">JPEG, PNG or WebP · up to 6 MB</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-gutter-sm">
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="h-10 rounded-lg px-gutter-md text-label-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            >
              Remove
            </button>
          )}
          <button
            type="button"
            onClick={() => input.current?.click()}
            aria-describedby={message ? errorId : undefined}
            className="h-10 rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-md text-on-surface hover:bg-surface-container"
          >
            {value ? "Change Photo" : "Browse Files"}
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept={TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void take(e.target.files?.[0]);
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
