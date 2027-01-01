import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LoaderCircle, Mic, Pencil, Printer, RotateCcw, Square } from "lucide-react";
import type { Metal } from "@/api";
import { Modal, useToast } from "@/components/ui";
import { CustomerField, type Customer } from "@/components/new-order/CustomerField";
import { PhotoUpload, type Photo } from "@/components/new-order/PhotoUpload";
import { ProcessTimeline } from "@/components/new-order/ProcessTimeline";
import { RiskCheck } from "@/components/new-order/RiskCheck";
import { Segmented } from "@/components/new-order/Segmented";
import { NewCustomerDialog, type NewCustomer } from "@/components/new-order/NewCustomerDialog";
import { SPEECH_LANGUAGES, useSpeech } from "@/hooks/useSpeech";
import { FieldError, Required, fieldClass, labelClass } from "@/components/new-order/styles";
import { cn } from "@/lib/cn";
import { useFilters } from "@/lib/filters";
import { formatClock, formatDmy } from "@/lib/format";
import { planStages, type PlannedStage } from "@/lib/workdays";
import {
  CUSTOMERS,
  GOLD_COLOURS,
  ITEMS,
  ORDER_TYPES,
  SHOP_CALENDAR,
  mockBookOrder,
  nextOrderNo,
  pastOrdersFor,
  stageDays,
} from "@/mocks/newOrder";
import { useMastersVersion } from "@/mocks/masters";
import { dayMinutes } from "@/mocks/settings";
import { MOCK_NOW, MOCK_USER } from "@/mocks/session";
import { LIVE } from "@/data/mode";
import { liveDesk } from "@/data/fromDesk";
import { bookLive } from "@/data/writes";
import { useEstimate, usePlan } from "@/hooks/useBooking";

/*
 * New Order — Stitch design "New Order — IJPL Order Tracking CRM".
 * Live mode: stage dates and the automatic delivery date come from POST /plan, the risk check
 * from POST /estimate, and Save books with orders.book. Mock mode plans by day in the browser
 * and saves into the sample list (src/mocks/newOrder.ts). Field rules follow the backend.
 */

/** Rupees with up to 2 decimals, commas allowed ("" = none). */
const rupees = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{1,8}(\.\d{1,2})?$/.test(v.replace(/,/g, "")), "Enter an amount like 15000 or 15000.50");

/** Touch / Purity choices (the shop's standard touches), plus "Other" for anything else. */
const TOUCHES = ["92", "84", "76", "59", "38"];

/** Indian mobile: strip spaces/()+- and a leading 91, then exactly 10 digits (old backend rule). */
const normalizeMobile = (x: string) => x.trim().replace(/[\s()+-]/g, "").replace(/^91(?=\d{10}$)/, "");

const schema = z
  .object({
    type: z.string().min(1, "Choose an order type"),
    kind: z.enum(["New", "Repeat"]),
    reason: z.string().trim().max(400),
    item: z.string(),
    /** "" = use the calculated date */
    due: z.string(),
    customerName: z.string().trim().min(1, "Enter the customer name").max(100, "Keep the name under 100 characters"),
    mobile: z
      .string()
      .min(1, "Enter the mobile number")
      .refine((v) => /^\d{10}$/.test(normalizeMobile(v)), "Enter a 10-digit mobile number"),
    advance: rupees,
    charges: rupees,
    notes: z.string().trim().max(400, "Keep the notes under 400 characters"),
    /** Original order number of a repeat ("" = not linked) */
    repeat: z.string(),
    touch: z
      .string()
      .trim()
      .min(1, "Enter the purity")
      .regex(/^\d{1,3}(\.\d{1,2})?$/, "Use up to 2 decimals, e.g. 83.50")
      .refine((v) => Number(v) > 0 && Number(v) <= 100, "Purity must be between 0.01 and 100"),
    weight: z
      .string()
      .trim()
      .min(1, "Enter the approximate weight")
      .regex(/^\d{1,6}(\.\d{1,3})?$/, "Use up to 3 decimals, e.g. 42.600")
      .refine((v) => Number(v) > 0, "Weight must be more than 0"),
    metal: z.custom<Metal>((v) => typeof v === "string"),
    owner: z.enum(["Customer", "IJPL"], { message: "Choose whose metal it is" }),
    /** Up to 6 design photos; the first is the main one */
    photos: z.array(z.custom<Photo>((p) => typeof p === "object" && p !== null)).max(6, "Up to 6 photos"),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "Repeat" && !v.reason)
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Record why this work is repeated" });
    // A repeat linked to its original order reuses the original's photos.
    if (!v.photos.length && !(v.kind === "Repeat" && v.repeat))
      ctx.addIssue({ code: "custom", path: ["photos"], message: "Add a design photo" });
  });

type FormIn = z.input<typeof schema>;
type Form = z.output<typeof schema>;

/** Working minutes as "6 h", "2 days" or "1.5 days" (`dayMins` = one shop day). */
function workTime(mins: number, dayMins: number) {
  if (mins < dayMins) return `${Math.round((mins / 60) * 10) / 10} h`;
  const d = Math.round((mins / dayMins) * 10) / 10;
  return `${d} ${d === 1 ? "day" : "days"}`;
}

/** Current IST time "HH:mm" (the old backend stores IST). */
const istClock = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(11, 16);

export function NewOrderPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { day } = useFilters();

  // Order Date & Time: working date from the top bar + live IST clock (server sets the real time on save).
  const [clock, setClock] = useState(istClock);
  useEffect(() => {
    const t = setInterval(() => setClock(istClock()), 15_000);
    return () => clearInterval(t);
  }, []);
  const orderStamp = `${day}T${clock}`;

  const [editingDue, setEditingDue] = useState(false);
  // State drives the button spinners; the ref is what the submit handler reads
  // (the handler is created before the click re-renders, so state would be stale).
  const [intent, setIntentState] = useState<"save" | "print">("save");
  const intentRef = useRef<"save" | "print">("save");
  const setIntent = (v: "save" | "print") => {
    intentRef.current = v;
    setIntentState(v);
  };
  // One request id per form: a retry after a lost reply returns the saved order, not a second one.
  // Renewed only after a successful save.
  const requestId = useRef(crypto.randomUUID());
  const [confirmLeave, setConfirmLeave] = useState(false);
  const dueInput = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    setFocus,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormIn, unknown, Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: ORDER_TYPES[0]?.id ?? "",
      kind: "New",
      reason: "",
      item: "",
      due: "",
      customerName: "",
      mobile: "",
      advance: "",
      charges: "",
      notes: "",
      repeat: "",
      touch: "",
      weight: "",
      metal: "Yellow gold",
      owner: "Customer",
      photos: [],
    },
  });

  const typeId = watch("type");
  const kind = watch("kind");
  const due = watch("due");
  const metal = watch("metal");
  const owner = watch("owner");
  const photos = watch("photos");
  const customerName = watch("customerName");
  const mobile = watch("mobile");
  const repeat = watch("repeat");
  const touch = watch("touch");
  const weight = watch("weight");
  const type = ORDER_TYPES.find((t) => t.id === typeId) ?? ORDER_TYPES[0]!;

  // Order type side effects: Item only for wholesale; silver types use "Silver".
  useEffect(() => {
    if (!type.wholesale) setValue("item", "");
    if (type.silver) setValue("metal", "Silver");
    else if (metal === "Silver") setValue("metal", "Yellow gold");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeId]);

  const mastersVersion = useMastersVersion(); // re-plan when lead times change in Masters
  // Mock mode: plan by whole days in the browser.
  const browserStages = useMemo(
    () => planStages(day, type.route.map((s) => ({ stage: s.label, days: stageDays(s.mins) })), SHOP_CALENDAR),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [day, type, mastersVersion],
  );
  // Live mode: the server's plan (working minutes, shop hours, holidays), starting now.
  const plan = usePlan(type.id, liveDesk?.version);
  const serverPlan = LIVE && plan.data?.type === type.id ? plan.data : undefined;
  const dayMins = dayMinutes();
  const stages: PlannedStage[] = serverPlan
    ? serverPlan.steps.map((st, i) => ({
        stage: st.label,
        days: st.mins / dayMins,
        start: i ? serverPlan.steps[i - 1]!.planned : MOCK_NOW,
        end: st.planned,
        label: workTime(st.mins, dayMins),
      }))
    : browserStages;
  const totalMins = serverPlan?.steps.reduce((t, st) => t + st.mins, 0) ?? 0;
  const calculated = serverPlan ? serverPlan.due.slice(0, 10) : browserStages.at(-1)!.end;
  const delivery = due || calculated;
  /** A delivery date typed by hand (sent to the server); "" = automatic. */
  const manualDue = due && due !== calculated ? due : "";
  const closeHour = String(liveDesk?.settings.calendar.close ?? 21).padStart(2, "0");

  // Risk check (/estimate) once purity and weight are valid.
  const ready = /^\d{1,3}(\.\d{1,2})?$/.test(touch.trim()) && Number(touch) > 0 && Number(touch) <= 100 && /^\d{1,6}(\.\d{1,3})?$/.test(weight.trim()) && Number(weight) > 0;
  const estimate = useEstimate(
    ready
      ? { type: type.id, kind, touch: touch.trim(), weight: weight.trim(), metal, ...(manualDue ? { due: `${manualDue}T${closeHour}:00` } : {}) }
      : null,
  );

  // Repeat orders can link to an earlier order of the same customer (same mobile).
  const pastOrders = useMemo(() => pastOrdersFor(normalizeMobile(mobile)), [mobile, mastersVersion]);
  const linked = pastOrders.find((o) => o.no === repeat);
  useEffect(() => {
    if (repeat && (kind !== "Repeat" || !linked)) setValue("repeat", "");
  }, [repeat, kind, linked, setValue]);

  const customerStatus = useMemo((): "existing" | "new" | "" => {
    const name = customerName.trim().toLowerCase();
    if (!name) return "";
    const m = normalizeMobile(mobile);
    return CUSTOMERS.some((c) => c.name.toLowerCase() === name && (!m || c.mobile === m)) ? "existing" : "new";
  }, [customerName, mobile]);

  const pickCustomer = (c: Customer) => {
    setValue("customerName", c.name, { shouldDirty: true, shouldValidate: true });
    setValue("mobile", c.mobile, { shouldDirty: true, shouldValidate: true });
    setExtra({ company: "", city: "" });
  };

  // "Add New" customer: company and city go to the Customer Master with the order.
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [extra, setExtra] = useState({ company: "", city: "" });
  const applyNewCustomer = (c: NewCustomer) => {
    setValue("customerName", c.name, { shouldDirty: true, shouldValidate: true });
    setValue("mobile", c.mobile, { shouldDirty: true, shouldValidate: true });
    setExtra({ company: c.company, city: c.city });
    setAddingCustomer(false);
  };

  // Touch / Purity: a standard touch from the list, or "Other" to type one.
  const [touchOther, setTouchOther] = useState(false);
  const touchChoice = touchOther ? "other" : TOUCHES.includes(touch.trim()) ? touch.trim() : "";

  // Notes by voice: each spoken phrase is added to the end of the notes.
  const [speechLang, setSpeechLang] = useState<string>(SPEECH_LANGUAGES[0].code);
  const speech = useSpeech((text) => {
    if (!text) return;
    const now = getValues("notes");
    setValue("notes", (now.trim() ? now.trimEnd() + " " : "") + text, { shouldDirty: true, shouldValidate: true });
  });

  const onSubmit = handleSubmit(async (v) => {
    if (v.due && v.due < day) return setError("due", { message: "Delivery cannot be before the order date" });
    if (type.wholesale && !v.item) return setError("item", { message: "Select a wholesale item" });
    // Old backend rule: a mobile already in the customer master must keep its name.
    const m = normalizeMobile(v.mobile);
    const owner = CUSTOMERS.find((c) => c.mobile === m);
    if (owner && owner.name.toLowerCase() !== v.customerName.toLowerCase())
      return setError("mobile", { message: `This mobile belongs to ${owner.name}. Pick that customer or check the number.` });

    const itemLabel = ITEMS.find((i) => i.id === v.item)?.name;
    let no: string;
    if (LIVE) {
      // Backend: POST /action/orders.book (adds a new customer to the master, stores the first
      // photo), then one orders.photo per extra photo.
      try {
        const saved = await bookLive({
          typeId: type.id,
          kind: v.kind,
          reason: v.reason,
          customer: v.customerName,
          mobile: m,
          weight: v.weight,
          touch: v.touch,
          advance: v.advance,
          metal: v.metal,
          owner: v.owner,
          item: type.wholesale ? v.item : "",
          due: manualDue,
          charges: v.charges,
          notes: v.notes,
          repeat: v.kind === "Repeat" ? v.repeat : "",
          company: extra.company,
          city: extra.city,
          // No new photo on a linked repeat: the server reuses the original's photos.
          photos: v.photos.map((p) => p.dataUrl),
        }, requestId.current);
        requestId.current = crypto.randomUUID();
        no = saved.no;
        if (saved.photosFailed)
          toast.error(
            `Order ${no} is saved, but ${saved.photosFailed} of the photos could not be added. ` +
              (saved.problem ? saved.problem : "Check the internet and add them again."),
          );
      } catch (e) {
        toast.error(e);
        return;
      }
    } else no = await mockBookOrder({
      customer: v.customerName,
      item: itemLabel ?? type.label,
      touch: Math.round(Number(v.touch) * 100),
      stage: type.route[0]!.label,
      stageId: type.route[0]!.id,
      due: delivery,
    }, {
      typeId: type.id,
      placedAt: orderStamp,
      kind: v.kind,
      customer: v.customerName,
      mobile: m,
      touch: Math.round(Number(v.touch) * 100),
      weightMg: Math.round(Number(v.weight) * 1000),
      metal: v.metal,
      charges: v.charges ? Math.round(Number(v.charges.replace(/,/g, "")) * 100) : null,
      advance: v.advance ? Math.round(Number(v.advance.replace(/,/g, "")) * 100) : null,
      due: delivery,
      staff: MOCK_USER.name.split(" ")[0]!,
      photo: v.photos[0]?.dataUrl ?? linked?.photo ?? null,
      photos: v.photos.length ? v.photos.slice(1).map((p) => p.dataUrl) : (linked?.photos ?? []),
      notes: v.notes,
      repeat: v.kind === "Repeat" ? v.repeat : "",
      reason: v.reason,
    });

    toast.success(`Order ${no} saved · delivery ${formatDmy(delivery)}`);
    navigate(intentRef.current === "print" ? `/orders/${no}/job-card?print=1` : "/dashboard");
  });

  const cancel = () => (isDirty || photos.length ? setConfirmLeave(true) : navigate(-1));

  const dueField = register("due");

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Create New Order</h1>
          <p className="text-body-md text-on-surface-variant">Enter jewellery specifications and customer details to generate a workshop job card.</p>
        </div>
        {/* TODO: new backend — old backend assigns the number on save; this is a preview. */}
        <div className="flex items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface px-gutter-md py-gutter-sm" title="Assigned when the order is saved">
          <span className="text-label-md text-on-surface-variant">Order No:</span>
          <span className="font-mono text-mono-md text-primary tabular-nums">{nextOrderNo()}</span>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 items-start gap-gutter-xl xl:grid-cols-12">
        <div className="flex flex-col gap-gutter-xl rounded-xl bg-surface p-gutter-lg shadow-[0_2px_10px_rgba(30,42,68,0.06)] sm:p-gutter-xl xl:col-span-8">
          {/* Section 1: timing & type */}
          <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="order-datetime" className={labelClass}>
                Order Date &amp; Time
              </label>
              <input
                id="order-datetime"
                type="text"
                readOnly
                value={`${formatDmy(orderStamp)} • ${formatClock(orderStamp)}`}
                className="h-11 cursor-not-allowed rounded-lg border border-outline-variant bg-surface-container px-gutter-md text-body-md text-on-surface-variant tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="order-type" className={labelClass}>
                Order Type
                <Required />
              </label>
              <select id="order-type" className={fieldClass} aria-invalid={!!errors.type} {...register("type")}>
                {ORDER_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <FieldError id="order-type-error" message={errors.type?.message} />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="delivery-date" className={labelClass}>
                Delivery Date
              </label>
              <div className="relative flex items-center">
                {editingDue ? (
                  <input
                    key="due-edit"
                    id="delivery-date"
                    type="date"
                    min={day}
                    {...dueField}
                    ref={(el) => {
                      dueField.ref(el);
                      dueInput.current = el;
                    }}
                    aria-invalid={!!errors.due}
                    aria-describedby="delivery-note"
                    className={cn(fieldClass, "bg-surface-container-low pr-10 tabular-nums")}
                  />
                ) : (
                  <input
                    key="due-calc"
                    id="delivery-date"
                    type="text"
                    readOnly
                    value={formatDmy(delivery)}
                    aria-describedby="delivery-note"
                    className={cn(fieldClass, "bg-surface-container-low pr-10 tabular-nums")}
                  />
                )}
                <button
                  type="button"
                  aria-label={editingDue ? "Use calculated delivery date" : "Edit delivery date"}
                  title={editingDue ? "Use calculated date" : "Edit delivery date"}
                  onClick={() => {
                    if (editingDue) {
                      setValue("due", "", { shouldDirty: true });
                      clearErrors("due");
                      setEditingDue(false);
                    } else {
                      setValue("due", calculated, { shouldDirty: true });
                      setEditingDue(true);
                      setTimeout(() => {
                        dueInput.current?.focus();
                        try {
                          dueInput.current?.showPicker();
                        } catch {
                          /* not supported */
                        }
                      });
                    }
                  }}
                  className="absolute right-2 inline-flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-primary"
                >
                  {editingDue ? <RotateCcw className="size-[18px]" aria-hidden /> : <Pencil className="size-[18px]" aria-hidden />}
                </button>
              </div>
              {errors.due ? (
                <FieldError id="delivery-note" message={errors.due.message} />
              ) : (
                <span id="delivery-note" className="text-label-sm text-on-surface-variant">
                  {manualDue
                    ? `Manual date · calculated is ${formatDmy(calculated)}`
                    : serverPlan
                      ? "Calculated by the server from shop hours"
                      : "Calculated from process days"}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="order-status" className={labelClass}>
                Order Status
                <Required />
              </label>
              <select id="order-status" className={fieldClass} {...register("kind")}>
                <option value="New">New Order</option>
                <option value="Repeat">Repeat Order</option>
              </select>
            </div>
          </div>

          {/* Repeat reason — required by the old backend for repeat orders */}
          {kind === "Repeat" && (
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-accent/40 bg-accent-container/40 p-gutter-md">
              <label htmlFor="repeat-reason" className={labelClass}>
                Reason for Repeat
                <Required />
              </label>
              <input
                id="repeat-reason"
                type="text"
                placeholder="e.g. Customer wants a second piece of the same design"
                aria-invalid={!!errors.reason}
                aria-describedby={errors.reason ? "repeat-reason-error" : undefined}
                className={fieldClass}
                {...register("reason")}
              />
              <FieldError id="repeat-reason-error" message={errors.reason?.message} />

              <label htmlFor="repeat-of" className={cn(labelClass, "mt-gutter-sm")}>
                Original Order
              </label>
              <select id="repeat-of" className={fieldClass} disabled={!pastOrders.length} aria-describedby="repeat-of-note" {...register("repeat")}>
                <option value="">{pastOrders.length ? "Not linked" : "No earlier orders for this mobile"}</option>
                {pastOrders.map((o) => (
                  <option key={o.no} value={o.no}>
                    {o.no} · {o.item} · {formatDmy(o.placedAt)}
                  </option>
                ))}
              </select>
              <span id="repeat-of-note" className="text-label-sm text-on-surface-variant">
                {linked
                  ? `Linked to ${linked.no}: its design photos are reused unless you add new ones.`
                  : "Enter the customer's mobile below to list their earlier orders."}
              </span>
            </div>
          )}

          {/* Wholesale item — only for Gold Ready Wholesale */}
          {type.wholesale && (
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-accent/40 bg-accent-container/40 p-gutter-md">
              <label htmlFor="wholesale-item" className={labelClass}>
                Item (Gold Ready Wholesale)
                <Required />
              </label>
              <select
                id="wholesale-item"
                className={fieldClass}
                aria-invalid={!!errors.item}
                aria-describedby={errors.item ? "wholesale-item-error" : undefined}
                {...register("item")}
              >
                <option value="">Select wholesale item...</option>
                {ITEMS.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
              <FieldError id="wholesale-item-error" message={errors.item?.message} />
            </div>
          )}

          {/* Section 2: customer */}
          <div className="grid grid-cols-1 gap-gutter-lg border-t border-outline-variant pt-gutter-lg sm:grid-cols-2">
            <CustomerField
              value={customerName}
              inputProps={register("customerName")}
              error={errors.customerName?.message}
              status={customerStatus}
              onPick={pickCustomer}
              onAddNew={() => {
                clearErrors(["customerName", "mobile"]);
                setAddingCustomer(true);
              }}
              onContact={({ name, mobile }) => {
                setValue("customerName", name, { shouldDirty: true, shouldValidate: true });
                setValue("mobile", mobile, { shouldDirty: true, shouldValidate: true });
                setExtra({ company: "", city: "" });
              }}
              onContactsUnsupported={() =>
                toast.info("Import from Contacts works in Chrome on Android phones. Type the details here instead.")
              }
            />

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="mobile-number" className={labelClass}>
                Mobile Number
                <Required />
              </label>
              <input
                id="mobile-number"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="+91 98XXX XXXXX"
                aria-invalid={!!errors.mobile}
                aria-describedby={errors.mobile ? "mobile-error" : undefined}
                className={cn(fieldClass, "tabular-nums")}
                {...register("mobile")}
              />
              <FieldError id="mobile-error" message={errors.mobile?.message} />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="advance-amount" className={labelClass}>
                Advance (₹)
              </label>
              <input
                id="advance-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                aria-invalid={!!errors.advance}
                aria-describedby={errors.advance ? "advance-error" : undefined}
                className={cn(fieldClass, "tabular-nums")}
                {...register("advance")}
              />
              <FieldError id="advance-error" message={errors.advance?.message} />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="charges-amount" className={labelClass}>
                Charges (₹)
              </label>
              <input
                id="charges-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                aria-invalid={!!errors.charges}
                aria-describedby={errors.charges ? "charges-error" : undefined}
                className={cn(fieldClass, "tabular-nums")}
                {...register("charges")}
              />
              <FieldError id="charges-error" message={errors.charges?.message} />
            </div>
          </div>

          {/* Section 3: metal & weight */}
          <div className="grid grid-cols-1 gap-gutter-lg border-t border-outline-variant pt-gutter-lg sm:grid-cols-2">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="purity" className={labelClass}>
                Touch / Purity %
                <Required />
              </label>
              <select
                id="purity"
                value={touchChoice}
                aria-invalid={!!errors.touch}
                aria-describedby={errors.touch ? "purity-error" : undefined}
                className={cn(fieldClass, "tabular-nums")}
                onChange={(e) => {
                  const v = e.target.value;
                  setTouchOther(v === "other");
                  setValue("touch", v === "other" ? "" : v, { shouldDirty: true, shouldValidate: v !== "other" });
                  if (v === "other") setTimeout(() => setFocus("touch"));
                }}
              >
                <option value="">Select purity...</option>
                {TOUCHES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="other">Other…</option>
              </select>
              {touchOther && (
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Type the purity, e.g. 83.50"
                  aria-label="Other purity"
                  aria-invalid={!!errors.touch}
                  className={cn(fieldClass, "mt-gutter-xs tabular-nums")}
                  {...register("touch")}
                />
              )}
              <FieldError id="purity-error" message={errors.touch?.message} />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="approx-weight" className={labelClass}>
                Approx. Order Weight (grams)
                <Required />
              </label>
              <input
                id="approx-weight"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                aria-invalid={!!errors.weight}
                aria-describedby={errors.weight ? "weight-error" : undefined}
                className={cn(fieldClass, "tabular-nums")}
                {...register("weight")}
              />
              <FieldError id="weight-error" message={errors.weight?.message} />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className={labelClass} id="metal-colour-label">
                Metal Colour
              </span>
              <Segmented<Metal>
                label="Metal Colour"
                options={type.silver ? [{ value: "Silver", label: "Silver" }] : GOLD_COLOURS}
                value={metal}
                onChange={(v) => setValue("metal", v, { shouldDirty: true })}
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>
                Whose Metal
                <Required />
              </span>
              <Segmented<"Customer" | "IJPL">
                label="Whose Metal"
                options={[
                  { value: "Customer", label: "Customer Metal" },
                  { value: "IJPL", label: "IJPL Metal" },
                ]}
                value={owner}
                onChange={(v) => setValue("owner", v, { shouldDirty: true, shouldValidate: true })}
                activeClass="bg-accent text-on-accent"
                invalid={!!errors.owner}
              />
              <FieldError id="owner-error" message={errors.owner?.message} />
            </div>
          </div>

          {/* Notes */}
          <div className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <label htmlFor="order-notes" className={labelClass}>
                Notes
              </label>
              {speech.supported && (
                <div className="flex items-center gap-gutter-xs">
                  <select
                    aria-label="Speaking language"
                    value={speechLang}
                    disabled={speech.listening}
                    onChange={(e) => setSpeechLang(e.target.value)}
                    className="h-10 rounded-lg border border-outline-variant bg-surface px-gutter-sm text-label-md text-on-surface"
                  >
                    {SPEECH_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => (speech.listening ? speech.stop() : speech.start(speechLang))}
                    aria-pressed={speech.listening}
                    className={cn(
                      "inline-flex h-10 items-center gap-gutter-xs rounded-lg px-gutter-md text-label-md",
                      speech.listening ? "animate-pulse bg-error text-on-primary" : "bg-accent-container text-on-accent-container hover:opacity-90",
                    )}
                  >
                    {speech.listening ? <Square className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
                    {speech.listening ? "Stop" : "Speak"}
                  </button>
                </div>
              )}
            </div>
            <textarea
              id="order-notes"
              rows={3}
              maxLength={400}
              placeholder="e.g. Engrave initials inside the band"
              aria-invalid={!!errors.notes}
              aria-describedby={errors.notes ? "notes-error" : undefined}
              className={cn(fieldClass, "h-auto py-gutter-sm")}
              {...register("notes")}
            />
            {speech.listening && (
              <span role="status" className="text-label-sm text-on-surface-variant">
                Listening… {speech.interim && <em className="text-on-surface">{speech.interim}</em>}
              </span>
            )}
            {speech.problem && (
              <span role="alert" className="text-label-sm text-error-text">
                {speech.problem}
              </span>
            )}
            <FieldError id="notes-error" message={errors.notes?.message} />
          </div>

          {/* Section 4: design photo */}
          <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-lg">
            <span className={labelClass}>
              Design Photos
              {!linked && <Required />}
            </span>
            {linked && !photos.length && (
              <div className="flex items-center gap-gutter-md rounded-lg border border-accent/40 bg-accent-container/40 p-gutter-sm">
                {linked.photo ? (
                  <img src={linked.photo} alt={`Design photo of ${linked.no}`} className="size-16 shrink-0 rounded-lg border border-outline-variant object-cover" />
                ) : null}
                <span className="text-label-md text-on-surface">Reusing the design photos of {linked.no}. Add photos below only if the design changed.</span>
              </div>
            )}
            <PhotoUpload
              value={photos}
              onChange={(p) => setValue("photos", p, { shouldDirty: true, shouldValidate: true })}
              error={errors.photos?.message}
              errorId="photo-error"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-gutter-md border-t border-outline-variant pt-gutter-lg sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={cancel}
              className="h-11 rounded-lg border border-outline-variant bg-surface px-gutter-xl text-label-lg text-on-surface transition-colors duration-100 hover:bg-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={() => setIntent("save")}
              disabled={isSubmitting}
              className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg bg-primary px-gutter-xl text-label-lg text-on-primary transition-colors duration-100 hover:opacity-95 disabled:opacity-70"
            >
              {isSubmitting && intent === "save" && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
              {isSubmitting && intent === "save" ? "Saving…" : "Save"}
            </button>
            <button
              type="submit"
              onClick={() => setIntent("print")}
              disabled={isSubmitting}
              className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg bg-accent px-gutter-xl text-label-lg text-on-accent shadow-sm transition-colors duration-100 hover:opacity-95 disabled:opacity-70"
            >
              {isSubmitting && intent === "print" ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Printer className="size-5" aria-hidden />}
              {isSubmitting && intent === "print" ? "Saving…" : "Save & Print Job Card"}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-lg xl:col-span-4">
          <ProcessTimeline
            typeLabel={type.label}
            stages={stages}
            delivery={calculated}
            totalLabel={serverPlan ? `${workTime(totalMins, dayMins)} total` : undefined}
            loading={LIVE && !serverPlan && plan.isFetching}
          />
          {LIVE && <RiskCheck estimate={estimate.data} loading={estimate.isFetching} error={estimate.error} ready={ready} />}
        </div>
      </form>

      <NewCustomerDialog
        open={addingCustomer}
        initial={customerStatus === "new" ? { name: customerName.trim(), mobile } : undefined}
        onClose={() => setAddingCustomer(false)}
        onDone={applyNewCustomer}
      />

      <Modal
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="Discard this order?"
        description="The details you entered will be lost."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setConfirmLeave(false)} className="h-10 rounded-lg border border-outline-variant bg-surface px-gutter-lg text-label-lg text-on-surface hover:bg-surface-container-low">
              Keep editing
            </button>
            <button type="button" onClick={() => navigate(-1)} className="h-10 rounded-lg bg-error px-gutter-lg text-label-lg text-on-primary hover:opacity-95">
              Discard
            </button>
          </>
        }
      >
        <p className="text-body-md text-on-surface-variant">Nothing has been saved yet.</p>
      </Modal>
    </div>
  );
}
