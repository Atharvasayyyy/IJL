import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ContactPickButton } from "@/components/ContactPickButton";
import { Dialog, DialogFooter, isMobile, mobileText, normalizeMobile } from "@/components/masters/ui";
import { cn } from "@/lib/cn";
import { CUSTOMERS } from "@/mocks/newOrder";
import { FieldError, Required, fieldClass, labelClass } from "./styles";

/**
 * New Order → "Add New": the Customer Master form (name, company, mobile, city) inside the order.
 * The customer is added to the Customer Master when the order is saved (the server does this for
 * a new mobile number), so Counter staff can add customers without the Masters page.
 */

export interface NewCustomer {
  name: string;
  mobile: string;
  company: string;
  city: string;
}

const schema = z.object({
  name: z.string().trim().min(1, "Enter the name").max(100, "Keep it under 100 characters"),
  company: z.string().trim().max(100, "Keep it under 100 characters"),
  mobile: z.string().min(1, "Enter the mobile number").refine(isMobile, "Enter a 10-digit mobile number"),
  city: z.string().trim().max(100, "Keep it under 100 characters"),
});
type Form = z.infer<typeof schema>;

const EMPTY: Form = { name: "", company: "", mobile: "", city: "" };

export function NewCustomerDialog({
  open,
  initial,
  onClose,
  onDone,
}: {
  open: boolean;
  /** Details already typed on the order (e.g. a name that wasn't found) */
  initial?: Partial<NewCustomer>;
  onClose: () => void;
  onDone: (c: NewCustomer) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (open) reset({ ...EMPTY, ...initial, mobile: initial?.mobile ? mobileText(normalizeMobile(initial.mobile)) : "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fromContacts = (c: { name: string; mobile: string }) => {
    if (c.name && !getValues("name").trim()) setValue("name", c.name, { shouldValidate: true });
    if (c.mobile) setValue("mobile", mobileText(c.mobile), { shouldValidate: true });
  };

  const submit = handleSubmit((v) => {
    const mobile = normalizeMobile(v.mobile);
    // A mobile is unique in the Customer Master.
    const known = CUSTOMERS.find((c) => c.mobile === mobile);
    if (known) return setError("mobile", { message: `This mobile already belongs to ${known.name}. Search for them instead.` });
    onDone({ name: v.name, mobile, company: v.company, city: v.city });
  });

  return (
    <Dialog open={open} onClose={onClose} title="Add New Customer">
      {/* The dialog sits in a portal, but React still passes its submit up to the order form: stop it here. */}
      <form
        onSubmit={(e) => {
          e.stopPropagation();
          void submit(e);
        }}
        noValidate className="flex flex-col gap-gutter-md p-gutter-xl">
        <ContactPickButton onPick={fromContacts} />
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="nc-name" className={labelClass}>
            Name
            <Required />
          </label>
          <input id="nc-name" placeholder="Enter full name" aria-invalid={!!errors.name} aria-describedby="nc-name-error" className={fieldClass} {...register("name")} />
          <FieldError id="nc-name-error" message={errors.name?.message} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="nc-company" className={labelClass}>
            Company Name
          </label>
          <input id="nc-company" placeholder="Enter company name" aria-invalid={!!errors.company} className={fieldClass} {...register("company")} />
          <FieldError id="nc-company-error" message={errors.company?.message} />
        </div>
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="nc-mobile" className={labelClass}>
              Mobile
              <Required />
            </label>
            <input
              id="nc-mobile"
              type="tel"
              inputMode="tel"
              placeholder="+91 98XXX XXXXX"
              aria-invalid={!!errors.mobile}
              aria-describedby="nc-mobile-error"
              className={cn(fieldClass, "tabular-nums")}
              {...register("mobile")}
            />
            <FieldError id="nc-mobile-error" message={errors.mobile?.message} />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="nc-city" className={labelClass}>
              City
            </label>
            <input id="nc-city" placeholder="Mumbai" aria-invalid={!!errors.city} className={fieldClass} {...register("city")} />
            <FieldError id="nc-city-error" message={errors.city?.message} />
          </div>
        </div>
        <p className="text-label-sm text-on-surface-variant">The customer is added to the Customer Master when this order is saved.</p>
        <DialogFooter onCancel={onClose} saveLabel="Use this customer" />
      </form>
    </Dialog>
  );
}
