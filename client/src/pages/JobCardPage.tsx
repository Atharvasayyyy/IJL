import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, Download, ImageOff, LoaderCircle, Printer, Share2 } from "lucide-react";
import { OrderQr } from "@/components/QrCode";
import { useToast } from "@/components/ui";
import { LIVE } from "@/data/mode";
import { fullOrder } from "@/data/moves";
import { liveDesk } from "@/data/fromDesk";
import { cn } from "@/lib/cn";
import { formatClock, formatDmy, formatRupees, formatTouch, formatWeight } from "@/lib/format";
import { getJobCard, orderTypeOf, type JobCardData } from "@/mocks/jobCards";
import { useMastersVersion } from "@/mocks/masters";
import { GOLD_COLOURS, routeOf } from "@/mocks/newOrder";
import { SETTINGS } from "@/mocks/settings";

/*
 * Job Card (A5) — Stitch design "Job Card (A5) — IJPL Order Tracking CRM".
 * Three copies: Workshop (everything), Customer (for the collection counter) and Karigar
 * (no customer contact or money). Compact / Full layout follows settings.format.
 * Print: A5 portrait, black & white. The app shell is hidden by `.no-print`, and each sheet is
 * laid out at its 720px design width then scaled to the A5 page (see `.job-card-sheet` in index.css).
 * "Print all 3" puts each copy on its own page. Download / Share make a PNG of the copy on
 * screen. The QR code is real ("JW:<no>", same as the server), so a printed card scans.
 */

type Copy = "workshop" | "customer" | "karigar";

const COPIES: { id: Copy; label: string; sign: string }[] = [
  { id: "workshop", label: "Workshop Copy", sign: "Karigar Sign" },
  { id: "customer", label: "Customer Copy", sign: "Customer Sign" },
  { id: "karigar", label: "Karigar Copy", sign: "Karigar Sign" },
];

type Format = "Compact" | "Full";

const mobileText = (m: string) => (m ? `+91 ${m.slice(0, 5)} ${m.slice(5)}` : "—");
const metalText = (m: string) => GOLD_COLOURS.find((c) => c.value === m)?.label ?? m;

const TOOL_BTN =
  "inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-lg text-on-surface transition-colors duration-100 hover:bg-surface-container-low disabled:opacity-60";

type CellSpec = { label: string; value: ReactNode; size?: "title" | "body" | "label" };

function Cell({ label, children, right, value = "body" }: { label: string; children: ReactNode; right?: boolean; value?: "title" | "body" | "label" }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-b border-outline p-gutter-sm", !right && "border-r")}>
      <span className="text-label-sm text-on-surface-variant uppercase">{label}</span>
      <span
        className={cn(
          "text-on-surface tabular-nums",
          value === "title" && "text-title-md",
          value === "body" && "text-body-md",
          value === "label" && "text-label-lg",
        )}
      >
        {children}
      </span>
    </div>
  );
}

/** Detail cells per copy. The karigar copy leaves out customer contact and money. */
function cellsFor(card: JobCardData, copy: Copy): CellSpec[] {
  const type = orderTypeOf(card.typeId);
  const status = card.kind === "Repeat" ? (card.repeat ? `Repeat of ${card.repeat}` : "Repeat Order") : "New Order";
  const common: CellSpec[] = [
    { label: "Order Type", value: type.label, size: "title" },
    { label: "Order Date & Time", value: `${formatDmy(card.placedAt)} • ${formatClock(card.placedAt)}` },
    { label: "Order Status", value: status, size: "label" },
  ];
  if (copy === "karigar")
    return [
      ...common,
      { label: "Touch", value: formatTouch(card.touch), size: "title" },
      { label: "Metal Colour", value: metalText(card.metal) },
      { label: "Weight", value: formatWeight(card.weightMg), size: "title" },
    ];
  return [
    ...common,
    { label: "Customer Name", value: card.customer, size: "title" },
    { label: "Mobile Number", value: mobileText(card.mobile) },
    { label: "Touch", value: formatTouch(card.touch), size: "title" },
    { label: "Metal Colour", value: metalText(card.metal) },
    { label: "Charges", value: formatRupees(card.charges) },
    { label: "Advance", value: formatRupees(card.advance) },
    { label: "Weight", value: formatWeight(card.weightMg), size: "title" },
  ];
}

function Sheet({
  card,
  copy,
  format,
  sheetRef,
  className,
}: {
  card: JobCardData;
  copy: Copy;
  format: Format;
  sheetRef?: React.Ref<HTMLElement>;
  className?: string;
}) {
  const type = orderTypeOf(card.typeId);
  const info = COPIES.find((c) => c.id === copy)!;
  const cells = cellsFor(card, copy);
  const full = format === "Full";
  const notes = card.notes?.trim();

  // Every design photo of the order (up to 6) on this one A5 sheet: 1 fills the box, 2 side by
  // side, 3–4 in a 2×2 grid, 5–6 in a 3×2 grid. Photos are 1600 px, so they stay sharp on paper.
  const images = [card.photo, ...(card.photos ?? [])].filter((x): x is string => !!x);
  // Full layout with several photos: a taller box (the A5 page has room), so each photo prints larger.
  const box = full ? (images.length > 1 ? 450 : 330) : 170;
  const cols = images.length <= 1 ? 1 : images.length <= 4 ? 2 : 3;
  const rows = Math.ceil(images.length / cols);
  const cell = images.length <= 2 ? box : Math.floor((box - (rows - 1) * 8) / rows);
  const photo = images.length ? (
    <div className={cn("grid w-full gap-2", cols === 2 && "grid-cols-2", cols === 3 && "grid-cols-3")}>
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={`Jewellery design photo ${i + 1} of ${images.length} for order ${card.no}`}
          style={{ maxHeight: cell, height: images.length > 2 ? cell : undefined }}
          className="w-full rounded-lg border border-outline object-contain grayscale"
        />
      ))}
    </div>
  ) : (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-gutter-sm rounded-lg border-2 border-dashed border-outline text-on-surface-variant",
        full ? "h-full min-h-[230px]" : "min-h-[140px]",
      )}
    >
      <ImageOff className="size-8" aria-hidden />
      <span className="text-label-md">No design photo attached</span>
    </div>
  );

  return (
    <article
      ref={sheetRef}
      aria-label={`Printable A5 Job Card for ${card.no}, ${info.label}`}
      className={cn(
        "job-card-sheet @container flex w-full max-w-[720px] flex-col gap-gutter-lg rounded-xl border-2 border-on-surface bg-surface p-gutter-lg shadow-[0_2px_10px_rgba(30,42,68,0.06)] sm:p-gutter-xl",
        className,
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b-2 border-on-surface pb-gutter-md">
        <div className="flex min-w-0 items-center gap-gutter-md">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface text-title-md text-on-surface" aria-hidden>
            IJ
          </div>
          <div className="flex min-w-0 flex-col">
            {/* Print header from Settings (kept in step with /desk). */}
            <span className="text-title-lg tracking-tight text-on-surface">{SETTINGS.header ? `${SETTINGS.header} · Job Card` : "Job Card"}</span>
            <span className="text-label-sm tracking-wider text-on-surface-variant uppercase">
              {/* The order's own saved stages (they don't change when the type is edited later). */}
              {(fullOrder(card.no)?.steps.map((st) => st.label) ?? routeOf(type)).join(" • ")}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className="text-label-sm text-on-surface uppercase">A5 {info.label}</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">{card.no}</span>
        </div>
      </header>

      {/* Order details + QR */}
      <section aria-label="Order Details and QR Code" className="grid grid-cols-1 items-stretch gap-gutter-lg @xl:grid-cols-12">
        <div className="grid grid-cols-2 rounded-lg border border-on-surface @xl:col-span-8">
          {cells.map((c, i) => (
            <Cell key={c.label} label={c.label} value={c.size} right={i % 2 === 1}>
              {c.value}
            </Cell>
          ))}
          {cells.length % 2 === 1 && <div className="border-b border-outline" aria-hidden />}
          <div className="col-span-2 flex items-center justify-between gap-gutter-sm rounded-b-lg bg-surface-container-low p-gutter-sm">
            <span className="text-label-md text-on-surface uppercase">Delivery Date</span>
            <span className="text-title-lg text-on-surface tabular-nums">{formatDmy(card.due)}</span>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-lg border border-on-surface bg-surface p-gutter-md @xl:col-span-4">
          <OrderQr no={card.no} className="size-36" />
          <div className="flex w-full flex-col items-center border-t border-outline pt-gutter-xs">
            <span className="font-mono text-title-md text-on-surface tabular-nums">{card.no}</span>
            <span className="text-label-md text-on-surface-variant">Staff: {card.staff}</span>
          </div>
        </div>
      </section>

      {full ? (
        /* Full: large design photo + typed notes and handwritten lines */
        <section aria-label="Design Photo and Notes" className="grid grid-cols-1 items-stretch gap-gutter-lg @xl:grid-cols-12">
          <div className="flex flex-col overflow-hidden rounded-lg border border-on-surface @xl:col-span-7">
            <div className="flex items-center justify-between border-b border-on-surface bg-surface-container-low px-gutter-md py-gutter-xs">
              <span className="text-label-md tracking-wider text-on-surface uppercase">{images.length > 1 ? `Design Photos (${images.length})` : "Design Photo"}</span>
              <span className="text-label-sm text-on-surface-variant">B&amp;W Print Mode</span>
            </div>
            <div className="flex min-h-[260px] flex-1 items-center justify-center bg-surface p-gutter-md @xl:min-h-[340px]">{photo}</div>
          </div>

          <div className="flex flex-col rounded-lg border border-on-surface @xl:col-span-5">
            <div className="flex items-center justify-between border-b border-on-surface bg-surface-container-low px-gutter-md py-gutter-xs">
              <span className="text-label-md tracking-wider text-on-surface uppercase">Notes</span>
              <span className="text-label-sm text-on-surface-variant">Handwritten</span>
            </div>
            {notes && <p className="border-b border-outline px-gutter-md py-gutter-sm text-body-md break-words text-on-surface">{notes}</p>}
            <ol className="flex flex-1 flex-col justify-between gap-gutter-xs p-gutter-md">
              {Array.from({ length: notes ? 7 : 9 }, (_, i) => (
                <li key={i} className="flex min-h-[32px] items-end gap-gutter-sm border-b border-outline pb-1">
                  <span className="w-5 shrink-0 font-mono text-label-md text-on-surface tabular-nums">{i + 1}.</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : (
        /* Compact: small photo + typed notes, no handwritten lines */
        <section aria-label="Design Photo and Notes" className="grid grid-cols-1 items-stretch gap-gutter-lg @xl:grid-cols-12">
          <div className="flex items-center justify-center rounded-lg border border-on-surface p-gutter-sm @xl:col-span-5">{photo}</div>
          <div className="flex flex-col rounded-lg border border-on-surface @xl:col-span-7">
            <div className="border-b border-on-surface bg-surface-container-low px-gutter-md py-gutter-xs">
              <span className="text-label-md tracking-wider text-on-surface uppercase">Notes</span>
            </div>
            <p className="flex-1 px-gutter-md py-gutter-sm text-body-md break-words text-on-surface">{notes || "—"}</p>
          </div>
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline pt-gutter-sm text-on-surface-variant">
        <span className="text-label-sm">
          {/* Print footer from Settings. */}
          {SETTINGS.footer}
          {copy === "customer" && `${SETTINGS.footer ? " · " : ""}Please bring this card to collect your order.`}
        </span>
        <span className="text-label-sm tabular-nums">{info.sign}: ______________________</span>
      </footer>
    </article>
  );
}

const fileName = (no: string, copy: Copy) => `${no}-${copy}-copy-job-card.png`;

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function JobCardPage() {
  useMastersVersion(); // re-render when /desk reloads (settings.format)
  const { no = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const card = getJobCard(no.toUpperCase());
  const [copy, setCopy] = useState<Copy>("workshop");
  /** Copies in the print job being prepared (null = not printing) */
  const [printing, setPrinting] = useState<Copy[] | null>(null);
  const [printed, setPrinted] = useState(false);
  const [imaging, setImaging] = useState<"download" | "share" | null>(null);
  const sheet = useRef<HTMLElement>(null);
  const format: Format = (LIVE ? liveDesk?.settings.format : undefined) ?? "Full";

  // Print once the requested copies are on the page; then back to the screen view.
  // The design photos are waited for (up to 10 s), so none prints as an empty box.
  useEffect(() => {
    if (!printing) return;
    let stop = false;
    const t = setTimeout(async () => {
      const pending = [...document.querySelectorAll<HTMLImageElement>(".job-card-sheet img")]
        .filter((img) => !img.complete)
        .map(
          (img) =>
            new Promise((done) => {
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", done, { once: true });
            }),
        );
      await Promise.race([Promise.all(pending), new Promise((done) => setTimeout(done, 10_000))]);
      if (stop) return;
      setPrinted(true);
      window.print();
      setPrinting(null);
    }, 50);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [printing]);

  // "Save & Print Job Card" lands here with ?print=1: open the print dialog once.
  useEffect(() => {
    if (!card || params.get("print") !== "1") return;
    setParams({}, { replace: true });
    const t = setTimeout(() => setPrinting(["workshop"]), 300); // let the photo and QR paint first
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate("/dashboard"));

  /** PNG of the copy on screen, laid out at the A5 design width. */
  const image = async () => {
    if (!sheet.current) throw Error("The job card is not ready yet");
    const { toBlob } = await import("html-to-image"); // loaded only when needed
    const blob = await toBlob(sheet.current, {
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      width: 720,
      style: { width: "720px", maxWidth: "none", margin: "0", boxShadow: "none" },
    });
    if (!blob) throw Error("Could not make the image");
    return blob;
  };

  const label = COPIES.find((c) => c.id === copy)!.label;

  // Make the image ahead of time: phones only open the share sheet straight after a tap,
  // and drawing the card takes a moment. Key = what is drawn (copy, format, card details).
  const imageKey = card ? JSON.stringify([copy, format, card]) : "";
  const ready = useRef<{ key: string; blob: Promise<Blob> } | null>(null);
  useEffect(() => {
    if (!imageKey) return;
    const t = setTimeout(() => {
      const blob = image();
      blob.catch(() => {}); // a failure shows when the button is used
      ready.current = { key: imageKey, blob };
    }, 800); // after the photo and QR have painted
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey]);
  const cachedImage = () => (ready.current?.key === imageKey ? ready.current.blob : image());

  const download = async () => {
    if (!card) return;
    setImaging("download");
    try {
      saveBlob(await cachedImage(), fileName(card.no, copy));
      toast.success(`${card.no} ${label} downloaded.`);
    } catch (e) {
      toast.error(e);
    } finally {
      setImaging(null);
    }
  };

  const share = async () => {
    if (!card) return;
    setImaging("share");
    try {
      const blob = await cachedImage();
      const file = new File([blob], fileName(card.no, copy), { type: "image/png" });
      const fallback = (why: string) => {
        saveBlob(blob, file.name);
        toast.info(`${why} The job card image was downloaded instead.`);
      };
      if (!navigator.canShare?.({ files: [file] })) return fallback("This browser can't share images.");
      try {
        await navigator.share({ files: [file], title: `Job card ${card.no}`, text: `Job card ${card.no} · delivery ${formatDmy(card.due)}` });
      } catch (e) {
        // Closing the share sheet is not an error.
        if (e instanceof DOMException && e.name === "AbortError") return;
        if (e instanceof DOMException && e.name === "NotAllowedError") return fallback("The browser blocked sharing.");
        throw e;
      }
    } catch (e) {
      toast.error(e);
    } finally {
      setImaging(null);
    }
  };

  if (!card)
    return (
      <div className="mx-auto flex max-w-[720px] flex-col items-center gap-gutter-md rounded-xl bg-surface p-gutter-xl text-center shadow-[0_2px_10px_rgba(30,42,68,0.06)]">
        <h1 className="text-title-lg text-on-surface">
          Order <span className="font-mono">{no}</span> not found
        </h1>
        <p className="text-body-md text-on-surface-variant">Check the order number, or scan the QR on the printed card again.</p>
        <Link to="/dashboard" className="inline-flex h-11 items-center rounded-lg bg-primary px-gutter-xl text-label-lg text-on-primary hover:opacity-95">
          Go to Dashboard
        </Link>
      </div>
    );

  const shown = printing ?? [copy];

  return (
    <div className="flex flex-col items-center gap-gutter-lg">
      {/* Action bar (not printed) */}
      <div className="no-print flex w-full max-w-[720px] flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <button type="button" onClick={back} className={TOOL_BTN}>
              <ArrowLeft className="size-[18px]" aria-hidden />
              Back
            </button>
            <div className="flex flex-col">
              <h1 className="text-title-lg text-on-surface">A5 Job Card Preview</h1>
              <p className="text-label-sm text-on-surface-variant">
                Black &amp; White • {format} format{LIVE ? " (from Settings)" : ""} • 148 × 210 mm
              </p>
            </div>
          </div>
          {printed && (
            <span role="status" className="rounded-full bg-success-container px-gutter-md py-gutter-xs text-label-sm text-on-success-container">
              A5 sheet sent to the printer
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div role="tablist" aria-label="Job card copy" className="inline-flex rounded-lg border border-outline-variant bg-surface p-1">
            {COPIES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={copy === c.id}
                onClick={() => setCopy(c.id)}
                className={cn(
                  "h-9 rounded-md px-gutter-md text-label-md transition-colors duration-100",
                  copy === c.id ? "bg-primary text-on-primary" : "text-on-surface hover:bg-surface-container-low",
                )}
              >
                {c.label.replace(" Copy", "")}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button type="button" onClick={download} disabled={!!imaging} className={TOOL_BTN}>
              {imaging === "download" ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : <Download className="size-[18px]" aria-hidden />}
              Download
            </button>
            <button type="button" onClick={share} disabled={!!imaging} className={TOOL_BTN}>
              {imaging === "share" ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : <Share2 className="size-[18px]" aria-hidden />}
              Share
            </button>
            <button type="button" onClick={() => setPrinting(["workshop", "customer", "karigar"])} className={TOOL_BTN}>
              <Printer className="size-[18px]" aria-hidden />
              Print all 3
            </button>
            <button
              type="button"
              onClick={() => setPrinting([copy])}
              className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg bg-accent px-gutter-xl text-label-lg text-on-accent shadow-sm transition-colors duration-100 hover:opacity-95"
            >
              <Printer className="size-5" aria-hidden />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* Printable A5 sheet(s), monochrome. Printing all copies puts each on its own page. */}
      {COPIES.filter((c) => shown.includes(c.id)).map((c, i, list) => (
        <Sheet
          key={c.id}
          card={card}
          copy={c.id}
          format={format}
          sheetRef={c.id === copy ? sheet : undefined}
          className={cn(i < list.length - 1 && "print:break-after-page", c.id !== copy && "hidden print:flex")}
        />
      ))}
    </div>
  );
}
