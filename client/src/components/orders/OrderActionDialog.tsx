import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { MoveOp, MoveOrderInput, Order } from "@/api";
import { Dialog, DialogFooter } from "@/components/masters/ui";
import { useToast } from "@/components/ui";
import { liveDesk } from "@/data/fromDesk";
import { LIVE } from "@/data/mode";
import { isStale, runMove } from "@/data/moves";
import { cn } from "@/lib/cn";
import { artisanName, formatStamp, formatWeight } from "@/lib/format";
import { nextStageLabel, reworkTargets } from "@/lib/orders";
import { KARIGARS, useMastersVersion } from "@/mocks/masters";
import { nowStamp } from "@/mocks/orderDetail";

/** Grams with up to 3 decimals, as the server accepts them (min 1 mg). */
const GRAMS = /^\d{1,8}(\.\d{1,3})?$/;
/** The server keeps up to 400 characters of text. */
const MAX_TEXT = 400;

const FIELD =
  "w-full rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none aria-invalid:border-error";

const TITLE: Record<MoveOp, string> = {
  issue: "Issue",
  receive: "Receive",
  hold: "Put on hold",
  resume: "Resume",
  rework: "Send back for rework",
  assign: "Assign karigar",
  promise: "Change promise date",
  note: "Add note",
  deliver: "Mark delivered",
};

const DONE: Record<MoveOp, string> = {
  issue: "issued",
  receive: "received",
  hold: "put on hold",
  resume: "resumed",
  rework: "sent back for rework",
  assign: "karigar assigned",
  promise: "promise date changed",
  note: "note added",
  deliver: "marked delivered",
};

function Field({ id, label, required, hint, error, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={id} className="text-label-md text-on-surface">
        {label} {required ? <span className="text-error-text">*</span> : <span className="text-on-surface-variant">(optional)</span>}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-hint`} role={error ? "alert" : undefined} className={error ? "text-label-sm text-error-text" : "text-label-sm text-on-surface-variant"}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

/**
 * The modal for one order action. Checks the fields the server requires, sends orders.move with
 * the order's current `rev`, shows a toast and calls `onDone`. A stale `rev` reloads the order.
 * Used by the Order Detail drawer and by Scan QR.
 */
export function OrderActionDialog({
  order,
  op,
  onClose,
  onDone,
}: {
  order: Order | null;
  op: MoveOp | null;
  onClose: () => void;
  onDone?: (op: MoveOp, input: MoveOrderInput) => void;
}) {
  useMastersVersion();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [weight, setWeight] = useState("");
  const [artisan, setArtisan] = useState("");
  const [reason, setReason] = useState("");
  const [to, setTo] = useState("");
  const [due, setDue] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fresh form for each opening.
  useEffect(() => {
    if (!order || !op) return;
    setWeight("");
    // Issue starts with the karigar already recorded at this stage.
    const now = order.visits.at(-1)?.artisan ?? "";
    setArtisan(op === "issue" ? (KARIGARS.find((k) => now.endsWith(" · " + k.id.slice(0, 6)))?.id ?? "") : "");
    setReason("");
    setTo(op === "rework" ? String(Math.min(order.index, order.steps.length - 1)) : "");
    setDue(order.due);
    setErrors({});
  }, [order, op]);

  if (!order || !op) return null;

  const now = LIVE ? (liveDesk?.at ?? nowStamp()) : nowStamp();
  const atDelivery = order.index >= order.steps.length;
  const current = order.steps[order.index]?.label ?? "Delivery";
  const from = order.visits.at(-1)?.label ?? current;
  const issuedMg = order.sent ? (order.visits.at(-1)?.gramsOut ?? null) : null;
  const targets = reworkTargets(order).filter((t) => t.to < order.steps.length);

  const showWeight = op === "issue" || op === "receive";
  const showKarigar = op === "assign" || (op === "issue" && !atDelivery) || (op === "receive" && !atDelivery);
  /** Issue: a karigar chosen for the stage being left is recorded first ("assign"). */
  const currentKarigar = order.visits.at(-1)?.artisan ?? "";
  const assignFirst = op === "issue" && !!artisan && !currentKarigar.endsWith(" · " + artisan.slice(0, 6));
  const reasonLabel =
    op === "deliver" ? "Collection proof / reference" : op === "note" ? "Note" : op === "hold" ? "Reason for hold" : "Reason";
  const needsReason = ["hold", "rework", "promise", "note", "deliver"].includes(op);

  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: "" }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const w = weight.trim();
    const r = reason.trim();
    const errs: Record<string, string> = {};
    if (showWeight && w && (!GRAMS.test(w) || Number(w) < 0.001)) errs.weight = "Enter grams, for example 12.345 (up to 3 decimals).";
    if (op === "assign" && !artisan) errs.artisan = "Choose a karigar.";
    if (needsReason && !r) errs.reason = op === "deliver" ? "Enter the collection proof or reference." : `Enter the ${reasonLabel.toLowerCase()}.`;
    if (op === "rework" && to === "") errs.to = "Choose the stage to send it back to.";
    if (op === "promise" && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(due) || due < now)) errs.due = "Choose a date and time in the future.";
    if (Object.values(errs).some(Boolean)) return setErrors(errs);

    const input: MoveOrderInput = {
      no: order.no,
      rev: order.rev,
      op,
      ...(r ? { reason: r } : {}),
      ...(showWeight ? { weight: w } : {}),
      ...(showKarigar && artisan && op !== "issue" ? { artisan } : {}),
      ...(op === "rework" ? { to: Number(to) } : {}),
      ...(op === "promise" ? { due } : {}),
    };
    setBusy(true);
    try {
      if (assignFirst) {
        await runMove({ no: order.no, rev: order.rev, op: "assign", artisan });
        input.rev = order.rev + 1;
      }
      await runMove(input);
    } catch (err) {
      if (isStale(err)) {
        toast.info("Updated by someone else, refreshing…");
        onClose();
      } else toast.error(err);
      return;
    } finally {
      setBusy(false);
    }
    toast.success(`Order ${order.no} ${DONE[op]}.`);
    onDone?.(op, input);
    onClose();
  };

  const title =
    op === "issue"
      ? `Issue ${order.no} to ${nextStageLabel(order)}`
      : op === "receive"
        ? `Receive ${order.no} at ${order.stage}`
        : `${TITLE[op]} · ${order.no}`;

  return (
    <Dialog open onClose={busy ? () => {} : onClose} title={title}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-lg px-gutter-xl py-gutter-lg">
        {op === "issue" && (
          <p className="flex flex-wrap items-center gap-gutter-sm rounded-lg bg-surface-container-low p-gutter-md text-title-md text-on-surface">
            <span>From {current}</span>
            <ArrowRight className="size-5 text-accent" aria-hidden />
            <span>To {nextStageLabel(order)}</span>
          </p>
        )}
        {op === "receive" && (
          <p className="text-body-md text-on-surface-variant">
            Confirm that {order.stage} has the order in hand{from !== order.stage ? ` (sent from ${from})` : ""}.
          </p>
        )}
        {op === "resume" && (
          <p className="rounded-lg border border-warning bg-warning-container p-gutter-md text-body-md text-on-warning-container">
            On hold: {order.hold}
          </p>
        )}
        {op === "assign" && order.visits.at(-1)?.artisan && (
          <p className="text-body-md text-on-surface-variant">Now: {artisanName(order.visits.at(-1)!.artisan)}</p>
        )}
        {op === "promise" && (
          <p className="text-body-md text-on-surface-variant">
            Promised now: {formatStamp(order.due)}
            {order.original !== order.due && ` · Original: ${formatStamp(order.original)}`}
          </p>
        )}

        {op === "rework" && (
          <Field id="act-to" label="Send back to" required error={errors.to}>
            <select id="act-to" value={to} onChange={(e) => (setTo(e.target.value), clear("to"))} aria-invalid={!!errors.to} className={cn(FIELD, "h-11")}>
              {targets.map((t) => (
                <option key={t.to} value={t.to}>
                  {t.label}
                  {t.to === order.index ? " (current)" : ""}
                </option>
              ))}
            </select>
          </Field>
        )}

        {showKarigar && (
          <Field id="act-karigar" label={op === "assign" ? `Karigar at ${current}` : op === "issue" ? `Karigar who worked on ${current}` : `Karigar at ${order.stage}`} required={op === "assign"} error={errors.artisan}>
            <select id="act-karigar" value={artisan} onChange={(e) => (setArtisan(e.target.value), clear("artisan"))} aria-invalid={!!errors.artisan} className={cn(FIELD, "h-11")}>
              <option value="">{op === "assign" ? "Choose a karigar" : "No karigar"}</option>
              {KARIGARS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </Field>
        )}

        {showWeight && (
          <Field
            id="act-weight"
            label={op === "issue" ? "Weight out (g)" : "Weight in (g)"}
            error={errors.weight}
            hint={issuedMg ? `Issued at ${formatWeight(issuedMg)}. A different reading is flagged as a weight mismatch.` : "Leave empty if it was not weighed."}
          >
            <input
              id="act-weight"
              value={weight}
              onChange={(e) => (setWeight(e.target.value), clear("weight"))}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.000"
              aria-invalid={!!errors.weight}
              className={cn(FIELD, "h-11 tabular-nums")}
            />
          </Field>
        )}

        {op === "promise" && (
          <Field id="act-due" label="New promise date and time" required error={errors.due}>
            <input
              id="act-due"
              type="datetime-local"
              value={due}
              min={now}
              onChange={(e) => (setDue(e.target.value), clear("due"))}
              aria-invalid={!!errors.due}
              className={cn(FIELD, "h-11")}
            />
          </Field>
        )}

        {needsReason && (
          <Field id="act-reason" label={reasonLabel} required error={errors.reason}>
            {op === "note" ? (
              <textarea
                id="act-reason"
                value={reason}
                onChange={(e) => (setReason(e.target.value), clear("reason"))}
                maxLength={MAX_TEXT}
                rows={3}
                aria-invalid={!!errors.reason}
                className={cn(FIELD, "py-gutter-sm")}
              />
            ) : (
              <input
                id="act-reason"
                value={reason}
                onChange={(e) => (setReason(e.target.value), clear("reason"))}
                maxLength={MAX_TEXT}
                autoComplete="off"
                aria-invalid={!!errors.reason}
                placeholder={op === "deliver" ? "e.g. Collected by customer · slip 1042" : ""}
                className={cn(FIELD, "h-11")}
              />
            )}
          </Field>
        )}

        <DialogFooter
          onCancel={onClose}
          busy={busy}
          saveLabel={
            busy
              ? "Saving…"
              : op === "issue"
                ? `Issue to ${nextStageLabel(order)}`
                : op === "receive"
                  ? `Receive at ${order.stage}`
                  : op === "resume"
                    ? "Resume work"
                    : TITLE[op]
          }
        />
      </form>
    </Dialog>
  );
}
