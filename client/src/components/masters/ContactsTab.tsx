import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/components/ui";
import { ContactPickButton } from "@/components/ContactPickButton";
import { FieldError, Required, fieldClass, labelClass } from "@/components/new-order/styles";
import { cn } from "@/lib/cn";
import { ORDERS } from "@/mocks/dashboard";
import { changed, newId, useMastersVersion, type Contact } from "@/mocks/masters";
import { LIVE } from "@/data/mode";
import { archiveLive, saveContactLive } from "@/data/writes";
import { CARD, ConfirmDelete, Dialog, DialogFooter, EmptyRow, RowActions, TD, TH, Toolbar, isMobile, mobileText, normalizeMobile } from "./ui";

/* Customers and Karigars tabs: same columns (name, company, mobile, city), same form. */

const schema = z.object({
  name: z.string().trim().min(1, "Enter the name").max(100, "Keep it under 100 characters"),
  company: z.string().trim().max(100, "Keep it under 100 characters"),
  mobile: z.string().min(1, "Enter the mobile number").refine(isMobile, "Enter a 10-digit mobile number"),
  city: z.string().trim().max(100, "Keep it under 100 characters"),
});
type Form = z.infer<typeof schema>;

export function ContactsTab({ kind, list }: { kind: "Customer" | "Karigar"; list: Contact[] }) {
  useMastersVersion();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const q = search.trim().toLowerCase();
  const rows = list
    .filter((c) => !q || [c.name, c.company, c.city, c.mobile].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));

  const ordersFor = (c: Contact) => ORDERS.filter((o) => o.customer === c.name).length;
  const noun = kind === "Customer" ? "customers" : "karigars";

  return (
    <div className="flex flex-col gap-gutter-md">
      <Toolbar
        search={search}
        onSearch={setSearch}
        placeholder={kind === "Customer" ? "Search customers by name, company, city..." : "Search karigars by name, workshop, city..."}
        onAdd={() => setEditing("new")}
      />

      <div className={cn(CARD, "overflow-x-auto")}>
        <table className="stack w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low">
              <th className={TH}>
                {kind === "Customer" ? "Name" : "Karigar Name"} <span className="text-error-text">*</span>
              </th>
              <th className={TH}>Company Name</th>
              <th className={TH}>
                Mobile <span className="text-error-text">*</span>
              </th>
              <th className={TH}>City</th>
              <th className={cn(TH, "text-right")}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-surface-container-low">
                <td className={cn(TD, "font-medium whitespace-nowrap text-on-surface")}>{c.name}</td>
                <td className={cn(TD, "text-on-surface-variant")}>{c.company || "—"}</td>
                <td className={cn(TD, "whitespace-nowrap text-on-surface tabular-nums")}>{mobileText(c.mobile)}</td>
                <td className={cn(TD, "text-on-surface-variant")}>{c.city || "—"}</td>
                <td className="px-gutter-lg py-gutter-md">
                  <RowActions name={c.name} onEdit={() => setEditing(c)} onDelete={() => setDeleting(c)} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && <EmptyRow cols={5}>{q ? `No ${noun} match “${search}”.` : `No ${noun} yet. Use Add New.`}</EmptyRow>}
          </tbody>
        </table>
      </div>

      <ContactDialog
        kind={kind}
        list={list}
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(c, isNew) => {
          toast.success(`${kind} ${c.name} ${isNew ? "added" : "saved"}`);
          setEditing(null);
        }}
      />

      <ConfirmDelete
        open={!!deleting}
        title={`Delete ${kind}`}
        message={
          deleting && (
            <>
              <p>
                Delete <strong className="text-on-surface">{deleting.name}</strong> from the {kind.toLowerCase()} list?
              </p>
              {kind === "Customer" && ordersFor(deleting) > 0 && (
                <p className="mt-gutter-sm">{ordersFor(deleting)} existing order(s) keep this customer's name.</p>
              )}
            </>
          )
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          const target = deleting!;
          if (LIVE) {
            // Backend: no hard delete. The record is archived (active: 0) and hidden here.
            try {
              await archiveLive(kind, target);
            } catch (e) {
              toast.error(e);
              return;
            }
          } else {
            const i = list.indexOf(target);
            if (i >= 0) list.splice(i, 1);
            changed();
          }
          toast.success(`${kind} ${target.name} deleted`);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function ContactDialog({
  kind,
  list,
  editing,
  onClose,
  onSaved,
}: {
  kind: "Customer" | "Karigar";
  list: Contact[];
  editing: Contact | "new" | null;
  onClose: () => void;
  onSaved: (c: Contact, isNew: boolean) => void;
}) {
  const current = editing && editing !== "new" ? editing : null;
  const defaults = useMemo<Form>(
    () => ({ name: current?.name ?? "", company: current?.company ?? "", mobile: current ? mobileText(current.mobile) : "", city: current?.city ?? "" }),
    [current],
  );
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<Form>({ resolver: zodResolver(schema), values: defaults });

  // From the phone's contact list: fills the mobile, and the name when it is still empty.
  const fromContacts = (c: { name: string; mobile: string }) => {
    if (c.name && !getValues("name").trim()) setValue("name", c.name, { shouldValidate: true, shouldDirty: true });
    if (c.mobile) setValue("mobile", mobileText(c.mobile), { shouldValidate: true, shouldDirty: true });
  };

  const submit = handleSubmit(async (v) => {
    const mobile = normalizeMobile(v.mobile);
    // Backend rule: a mobile is unique within customers (and within karigars).
    const clash = list.find((c) => c.mobile === mobile && c !== current);
    if (clash) return setError("mobile", { message: `This mobile already belongs to ${clash.name}` });
    if (LIVE) {
      // Backend: POST /action/directory.save
      const c: Contact = { id: current?.id ?? "", name: v.name, company: v.company, mobile, city: v.city };
      try {
        c.id = await saveContactLive(kind, c, !current);
      } catch (e) {
        return setError("name", { message: e instanceof Error ? e.message : "Could not save" });
      }
      onSaved(c, !current);
    } else if (current) {
      Object.assign(current, { name: v.name, company: v.company, mobile, city: v.city });
      changed();
      onSaved(current, false);
    } else {
      const c: Contact = { id: newId(kind === "Customer" ? "c" : "k"), name: v.name, company: v.company, mobile, city: v.city };
      list.push(c);
      changed();
      onSaved(c, true);
    }
  });

  return (
    <Dialog open={!!editing} onClose={onClose} title={`${current ? "Edit" : "Add"} ${kind}`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md p-gutter-xl">
        <ContactPickButton onPick={fromContacts} />
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="m-name" className={labelClass}>
            Name
            <Required />
          </label>
          <input id="m-name" placeholder="Enter full name" aria-invalid={!!errors.name} aria-describedby="m-name-error" className={fieldClass} {...register("name")} />
          <FieldError id="m-name-error" message={errors.name?.message} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="m-company" className={labelClass}>
            Company Name
          </label>
          <input id="m-company" placeholder="Enter company or workshop name" aria-invalid={!!errors.company} className={fieldClass} {...register("company")} />
          <FieldError id="m-company-error" message={errors.company?.message} />
        </div>
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="m-mobile" className={labelClass}>
              Mobile
              <Required />
            </label>
            <input
              id="m-mobile"
              type="tel"
              inputMode="tel"
              placeholder="+91 98XXX XXXXX"
              aria-invalid={!!errors.mobile}
              aria-describedby="m-mobile-error"
              className={cn(fieldClass, "tabular-nums")}
              {...register("mobile")}
            />
            <FieldError id="m-mobile-error" message={errors.mobile?.message} />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="m-city" className={labelClass}>
              City
            </label>
            <input id="m-city" placeholder="Mumbai" aria-invalid={!!errors.city} className={fieldClass} {...register("city")} />
            <FieldError id="m-city-error" message={errors.city?.message} />
          </div>
        </div>
        <DialogFooter onCancel={onClose} />
      </form>
    </Dialog>
  );
}
