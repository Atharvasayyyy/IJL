import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, ImageOff, Printer } from "lucide-react";
import { OrderQr } from "@/components/QrCode";
import { cn } from "@/lib/cn";
import { formatClock, formatDmy, formatRupees, formatTouch, formatWeight } from "@/lib/format";
import { getJobCard, orderTypeOf } from "@/mocks/jobCards";
import { GOLD_COLOURS, routeOf } from "@/mocks/newOrder";
import { WORKSHOP_LABEL } from "@/mocks/session";

/*
 * Job Card (A5) — Stitch design "Job Card (A5) — IJPL Order Tracking CRM".
 * FRONTEND ONLY: details come from src/mocks/jobCards.ts.
 * Print: A5 portrait, black & white. The app shell is hidden by `.no-print`, and the sheet is
 * laid out at its 720px design width then scaled to the A5 page (see `.job-card-sheet` in index.css).
 * The QR code is real ("JW:<no>", same as the old backend), so a printed card scans.
 */

const mobileText = (m: string) => `+91 ${m.slice(0, 5)} ${m.slice(5)}`;
const metalText = (m: string) => GOLD_COLOURS.find((c) => c.value === m)?.label ?? m;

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

export function JobCardPage() {
  const { no = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const card = getJobCard(no.toUpperCase());
  const [printed, setPrinted] = useState(false);

  const print = () => {
    setPrinted(true);
    window.print();
  };

  // "Save & Print Job Card" lands here with ?print=1: open the print dialog once.
  useEffect(() => {
    if (!card || params.get("print") !== "1") return;
    setParams({}, { replace: true });
    const t = setTimeout(print, 300); // let the photo and QR paint first
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate("/dashboard"));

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

  const type = orderTypeOf(card.typeId);

  return (
    <div className="flex flex-col items-center gap-gutter-lg">
      {/* Action bar (not printed) */}
      <div className="no-print flex w-full max-w-[720px] flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={back}
            className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-lg text-label-lg text-on-surface transition-colors duration-100 hover:bg-surface-container-low"
          >
            <ArrowLeft className="size-[18px]" aria-hidden />
            Back
          </button>
          <div className="flex flex-col">
            <h1 className="text-title-lg text-on-surface">A5 Job Card Preview</h1>
            <p className="text-label-sm text-on-surface-variant">Black &amp; White • Print-Friendly (148 × 210 mm)</p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {printed && (
            <span role="status" className="rounded-full bg-success-container px-gutter-md py-gutter-xs text-label-sm text-on-success-container">
              A5 sheet ready for printer
            </span>
          )}
          <button
            type="button"
            onClick={print}
            className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg bg-accent px-gutter-xl text-label-lg text-on-accent shadow-sm transition-colors duration-100 hover:opacity-95"
          >
            <Printer className="size-5" aria-hidden />
            Print
          </button>
        </div>
      </div>

      {/* Printable A5 sheet (monochrome) */}
      <article
        aria-label={`Printable A5 Job Card for ${card.no}`}
        className="job-card-sheet @container flex w-full max-w-[720px] flex-col gap-gutter-lg rounded-xl border-2 border-on-surface bg-surface p-gutter-lg shadow-[0_2px_10px_rgba(30,42,68,0.06)] sm:p-gutter-xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b-2 border-on-surface pb-gutter-md">
          <div className="flex min-w-0 items-center gap-gutter-md">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface text-title-md text-on-surface" aria-hidden>
              IJ
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="text-title-lg tracking-tight text-on-surface">IJPL WORKSHOP JOB CARD</span>
              <span className="text-label-sm tracking-wider text-on-surface-variant uppercase">{routeOf(type).join(" • ")}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end text-right">
            <span className="text-label-sm text-on-surface-variant uppercase">A5 Production Copy</span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">{card.no}</span>
          </div>
        </header>

        {/* Order details + QR */}
        <section aria-label="Order Details and QR Code" className="grid grid-cols-1 items-stretch gap-gutter-lg @xl:grid-cols-12">
          <div className="grid grid-cols-2 rounded-lg border border-on-surface @xl:col-span-8">
            <Cell label="Order Type" value="title">
              {type.label}
            </Cell>
            <Cell label="Order Date & Time" right>
              {formatDmy(card.placedAt)} • {formatClock(card.placedAt)}
            </Cell>
            <Cell label="Order Status" value="label">
              {card.kind === "Repeat" ? "Repeat Order" : "New Order"}
            </Cell>
            <Cell label="Customer Name" value="title" right>
              {card.customer}
            </Cell>
            <Cell label="Mobile Number">{mobileText(card.mobile)}</Cell>
            <Cell label="Touch" value="title" right>
              {formatTouch(card.touch)}
            </Cell>
            <Cell label="Metal Colour">{metalText(card.metal)}</Cell>
            {/* TODO: new backend — charges are not entered on the New Order page yet (old backend: charges). */}
            <Cell label="Charges" right>
              {formatRupees(card.charges)}
            </Cell>
            <Cell label="Advance">{formatRupees(card.advance)}</Cell>
            <Cell label="Weight" value="title" right>
              {formatWeight(card.weightMg)}
            </Cell>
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

        {/* Design photo + handwritten notes */}
        <section aria-label="Design Photo and Handwritten Notes" className="grid grid-cols-1 items-stretch gap-gutter-lg @xl:grid-cols-12">
          <div className="flex flex-col overflow-hidden rounded-lg border border-on-surface @xl:col-span-7">
            <div className="flex items-center justify-between border-b border-on-surface bg-surface-container-low px-gutter-md py-gutter-xs">
              <span className="text-label-md tracking-wider text-on-surface uppercase">Design Photo</span>
              <span className="text-label-sm text-on-surface-variant">B&amp;W Print Mode</span>
            </div>
            <div className="flex min-h-[260px] flex-1 items-center justify-center bg-surface p-gutter-md @xl:min-h-[340px]">
              {card.photo ? (
                <img
                  src={card.photo}
                  alt={`Jewellery design photo for order ${card.no}`}
                  className="h-full max-h-[330px] w-full rounded-lg border border-outline object-contain grayscale contrast-125"
                />
              ) : (
                <div className="flex h-full min-h-[230px] w-full flex-col items-center justify-center gap-gutter-sm rounded-lg border-2 border-dashed border-outline text-on-surface-variant">
                  <ImageOff className="size-8" aria-hidden />
                  <span className="text-label-md">No design photo attached</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col rounded-lg border border-on-surface @xl:col-span-5">
            <div className="flex items-center justify-between border-b border-on-surface bg-surface-container-low px-gutter-md py-gutter-xs">
              <span className="text-label-md tracking-wider text-on-surface uppercase">Notes (1–9)</span>
              <span className="text-label-sm text-on-surface-variant">Handwritten</span>
            </div>
            <ol className="flex flex-1 flex-col justify-between gap-gutter-xs p-gutter-md">
              {Array.from({ length: 9 }, (_, i) => (
                <li key={i} className="flex min-h-[32px] items-end gap-gutter-sm border-b border-outline pb-1">
                  <span className="w-5 shrink-0 font-mono text-label-md text-on-surface tabular-nums">{i + 1}.</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline pt-gutter-sm text-on-surface-variant">
          <span className="text-label-sm">IJPL {WORKSHOP_LABEL}</span>
          <span className="text-label-sm tabular-nums">Karigar Sign: ______________________</span>
        </footer>
      </article>
    </div>
  );
}
