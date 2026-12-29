import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/components/ui";
import { FieldError, Required, fieldClass, labelClass } from "@/components/new-order/styles";
import { cn } from "@/lib/cn";
import { ITEMS, ITEM_CATEGORIES, changed, newId, useMastersVersion, type Item, type ItemCategory } from "@/mocks/masters";
import { LIVE } from "@/data/mode";
import { archiveLive, saveItemLive } from "@/data/writes";
import { CARD, ConfirmDelete, Dialog, DialogFooter, EmptyRow, RowActions, TD, TH, Toolbar } from "./ui";

/* Items tab: name + category. Items appear in New Order's wholesale Item list. */

const CHIP: Record<ItemCategory, string> = {
  Rings: "bg-primary-container text-on-primary-container",
  Necklaces: "bg-primary-container text-on-primary-container",
  Chains: "bg-primary-container text-on-primary-container",
  Pendants: "bg-primary-container text-on-primary-container",
  Bangles: "bg-accent-container text-on-accent-container",
  Earrings: "bg-accent-container text-on-accent-container",
  Mangalsutra: "bg-accent-container text-on-accent-container",
  Other: "bg-neutral-container text-on-neutral-container",
};

const schema = z.object({
  name: z.string().trim().min(1, "Enter the item name").max(100, "Keep it under 100 characters"),
  category: z.enum(ITEM_CATEGORIES, { message: "Choose a category" }),
});
type Form = z.infer<typeof schema>;

export function ItemsTab() {
  useMastersVersion();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);

  const q = search.trim().toLowerCase();
  const rows = ITEMS.filter((i) => !q || i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q));

  return (
    <div className="flex flex-col gap-gutter-md">
      <Toolbar search={search} onSearch={setSearch} placeholder="Search items by name or category..." onAdd={() => setEditing("new")} />

      <div className={cn(CARD, "overflow-x-auto")}>
        <table className="stack w-full min-w-[480px] border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low">
              <th className={TH}>Item Name</th>
              <th className={TH}>Category</th>
              <th className={cn(TH, "text-right")}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.map((i) => (
              <tr key={i.id} className="hover:bg-surface-container-low">
                <td className={cn(TD, "font-medium text-on-surface")}>{i.name}</td>
                <td className="px-gutter-lg py-gutter-md">
                  <span className={cn("rounded-full px-gutter-sm py-gutter-xs text-label-sm", CHIP[i.category])}>{i.category}</span>
                </td>
                <td className="px-gutter-lg py-gutter-md">
                  <RowActions name={i.name} onEdit={() => setEditing(i)} onDelete={() => setDeleting(i)} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && <EmptyRow cols={3}>{q ? `No items match “${search}”.` : "No items yet. Use Add New."}</EmptyRow>}
          </tbody>
        </table>
      </div>

      <ItemDialog
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(i, isNew) => {
          toast.success(`Item ${i.name} ${isNew ? "added" : "saved"}`);
          setEditing(null);
        }}
      />

      <ConfirmDelete
        open={!!deleting}
        title="Delete Item"
        message={
          deleting && (
            <p>
              Delete <strong className="text-on-surface">{deleting.name}</strong>? It will no longer be offered on New Order.
            </p>
          )
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          const target = deleting!;
          if (LIVE) {
            // Backend: items are archived (active: 0), so old orders keep their item name.
            try {
              await archiveLive("Item", target);
            } catch (e) {
              toast.error(e);
              return;
            }
          } else {
            ITEMS.splice(ITEMS.indexOf(target), 1);
            changed();
          }
          toast.success(`Item ${target.name} deleted`);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function ItemDialog({ editing, onClose, onSaved }: { editing: Item | "new" | null; onClose: () => void; onSaved: (i: Item, isNew: boolean) => void }) {
  const current = editing && editing !== "new" ? editing : null;
  const defaults = useMemo(() => ({ name: current?.name ?? "", category: (current?.category ?? "") as ItemCategory }), [current]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Form>({ resolver: zodResolver(schema), values: defaults });

  const submit = handleSubmit(async (v) => {
    // Backend rule: item names are unique, ignoring case.
    if (ITEMS.some((i) => i !== current && i.name.toLowerCase() === v.name.toLowerCase()))
      return setError("name", { message: "An item with this name already exists" });
    if (LIVE) {
      // Backend: POST /action/directory.save (kind Item, with category)
      const i: Item = { id: current?.id ?? "", ...v };
      try {
        i.id = await saveItemLive(i, !current);
      } catch (e) {
        return setError("name", { message: e instanceof Error ? e.message : "Could not save" });
      }
      onSaved(i, !current);
    } else if (current) {
      Object.assign(current, v);
      changed();
      onSaved(current, false);
    } else {
      const i: Item = { id: newId("i"), ...v };
      ITEMS.push(i);
      changed();
      onSaved(i, true);
    }
  });

  return (
    <Dialog open={!!editing} onClose={onClose} title={`${current ? "Edit" : "Add"} Item`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md p-gutter-xl">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="item-name" className={labelClass}>
            Item Name
            <Required />
          </label>
          <input id="item-name" placeholder="e.g. 22K Carved Bangle" aria-invalid={!!errors.name} aria-describedby="item-name-error" className={fieldClass} {...register("name")} />
          <FieldError id="item-name-error" message={errors.name?.message} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="item-category" className={labelClass}>
            Category
            <Required />
          </label>
          <select id="item-category" aria-invalid={!!errors.category} aria-describedby="item-category-error" className={fieldClass} {...register("category")}>
            <option value="">Select category...</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <FieldError id="item-category-error" message={errors.category?.message} />
        </div>
        <DialogFooter onCancel={onClose} />
      </form>
    </Dialog>
  );
}
