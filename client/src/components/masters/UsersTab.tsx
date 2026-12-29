import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Info } from "lucide-react";
import { ROLES, type Role } from "@/api";
import { useToast } from "@/components/ui";
import { FieldError, Required, fieldClass, labelClass } from "@/components/new-order/styles";
import { cn } from "@/lib/cn";
import {
  MODULES,
  PERMISSION_OPS,
  ROLE_LABEL,
  SELF_USER_ID,
  USERS,
  accessLevel,
  changed,
  defaultPermissions,
  newId,
  useMastersVersion,
  type User,
} from "@/mocks/masters";
import { LIVE } from "@/data/mode";
import { archiveUserLive, queuePermissionsSave, saveUserLive } from "@/data/writes";
import { CARD, ConfirmDelete, Dialog, DialogFooter, EmptyRow, RowActions, Toolbar, isMobile, mobileText, normalizeMobile } from "./ui";

/*
 * Users tab: users table + Module Permissions for the selected user.
 * Roles are the old backend's four (shown with the design's names). The permission grid is
 * kept per user but not enforced yet: today, access still follows the role.
 * Users and their permission ticks are saved (saveUserLive / queuePermissionsSave).
 * TODO: new backend — enforce the per-module permissions (the server checks only the role).
 */

const ROLE_CHIP: Record<Role, string> = {
  Admin: "bg-accent-container text-on-accent-container",
  Counter: "bg-primary-container text-on-primary-container",
  Workshop: "bg-primary-container text-on-primary-container",
  Viewer: "bg-neutral-container text-on-neutral-container",
};
const ACCESS_CHIP = {
  "Full Access": "bg-success-container text-on-success-container",
  Custom: "bg-info-container text-on-info-container",
  "View Only": "bg-neutral-container text-on-neutral-container",
  "No Access": "bg-error-container text-on-error-container",
};
const THu = "px-gutter-md py-gutter-md text-label-sm tracking-wider text-on-surface-variant uppercase";

export function UsersTab() {
  useMastersVersion();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(SELF_USER_ID);
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const q = search.trim().toLowerCase();
  const rows = USERS.filter((u) => !q || u.name.toLowerCase().includes(q) || ROLE_LABEL[u.role].toLowerCase().includes(q) || u.mobile.includes(q) || u.staffId.toLowerCase().includes(q));
  const selected = USERS.find((u) => u.id === selectedId) ?? USERS[0];

  return (
    <div className="flex flex-col gap-gutter-md">
      <Toolbar search={search} onSearch={setSearch} placeholder="Search users by name or role..." onAdd={() => setEditing("new")} />

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        <div className={cn(CARD, "overflow-x-auto lg:col-span-7")}>
          <table className="stack w-full min-w-[520px] border-collapse text-left">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low">
                <th className={THu}>Name</th>
                <th className={THu}>Staff ID</th>
                <th className={THu}>Mobile</th>
                <th className={THu}>Role</th>
                <th className={cn(THu, "text-right")}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((u) => {
                const active = u.id === selected?.id;
                return (
                  <tr
                    key={u.id}
                    aria-selected={active}
                    onClick={() => setSelectedId(u.id)}
                    className={cn("cursor-pointer", active ? "bg-surface-container-low" : "hover:bg-surface-container-low")}
                  >
                    <td className="px-gutter-md py-gutter-md text-body-md font-medium whitespace-nowrap text-on-surface">
                      <button
                        type="button"
                        onClick={() => setSelectedId(u.id)}
                        aria-label={`Show permissions for ${u.name}`}
                        className="text-left hover:underline focus-visible:underline"
                      >
                        {u.name}
                      </button>
                      {u.id === SELF_USER_ID && <span className="ml-gutter-xs text-label-sm text-on-surface-variant">(you)</span>}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-mono text-body-md whitespace-nowrap text-on-surface">{u.staffId || "—"}</td>
                    <td className="px-gutter-md py-gutter-md text-body-md whitespace-nowrap text-on-surface tabular-nums">{mobileText(u.mobile)}</td>
                    <td className="px-gutter-md py-gutter-md">
                      <span className={cn("rounded-full px-gutter-sm py-gutter-xs text-label-sm whitespace-nowrap", ROLE_CHIP[u.role])}>{ROLE_LABEL[u.role]}</span>
                    </td>
                    <td className="px-gutter-md py-gutter-md" onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        name={u.name}
                        onEdit={() => setEditing(u)}
                        onDelete={() => setDeleting(u)}
                        deleteDisabled={u.id === SELF_USER_ID ? "You can't delete your own account" : undefined}
                      />
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <EmptyRow cols={5}>{q ? `No users match “${search}”.` : "No users yet."}</EmptyRow>}
            </tbody>
          </table>
        </div>

        {selected && <PermissionsPanel user={selected} />}
      </div>

      <UserDialog
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(u, isNew) => {
          toast.success(`User ${u.name} ${isNew ? "added" : "saved"}`);
          setSelectedId(u.id);
          setEditing(null);
        }}
      />

      <ConfirmDelete
        open={!!deleting}
        title="Delete User"
        message={
          deleting && (
            <p>
              Delete <strong className="text-on-surface">{deleting.name}</strong>? They will no longer be able to sign in.
            </p>
          )
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          const target = deleting!;
          if (LIVE) {
            // Backend: the login is deactivated (active: 0) and can't sign in any more.
            try {
              await archiveUserLive(target);
            } catch (e) {
              toast.error(e);
              return;
            }
          } else {
            USERS.splice(USERS.indexOf(target), 1);
            changed();
          }
          if (selectedId === target.id) setSelectedId(SELF_USER_ID);
          toast.success(`User ${target.name} deleted`);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function PermissionsPanel({ user }: { user: User }) {
  const toast = useToast();
  const locked = user.role === "Admin";
  const level = accessLevel(user.permissions);
  return (
    <div className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-lg lg:col-span-5")}>
      <header className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
        <div>
          <h2 className="text-title-md text-on-surface">Module Permissions</h2>
          <p className="text-label-sm text-on-surface-variant">
            {user.name} • {ROLE_LABEL[user.role]}
          </p>
        </div>
        <span className={cn("rounded-full px-gutter-sm py-gutter-xs text-label-sm whitespace-nowrap", ACCESS_CHIP[level])}>{level}</span>
      </header>

      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-outline-variant">
            <th className="py-gutter-xs text-label-sm text-on-surface-variant">Module</th>
            {PERMISSION_OPS.map((op) => (
              <th key={op} className="py-gutter-xs text-center text-label-sm text-on-surface-variant">
                {op}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {MODULES.map((m) => (
            <tr key={m}>
              <td className="py-gutter-sm text-label-md text-on-surface">{m}</td>
              {PERMISSION_OPS.map((op) => (
                <td key={op} className="py-gutter-sm text-center">
                  <input
                    type="checkbox"
                    checked={user.permissions[m][op]}
                    aria-disabled={locked || undefined}
                    aria-label={`${m} ${op}`}
                    title={locked ? "Admins always have full access" : undefined}
                    onChange={(e) => {
                      if (locked) return; // Admin rights are fixed
                      const row = { ...user.permissions[m], [op]: e.target.checked };
                      // Create, Edit or Delete without View makes no sense: turn View on with them.
                      if (op !== "View" && e.target.checked) row.View = true;
                      // Turning View off turns the rest off.
                      if (op === "View" && !e.target.checked) Object.assign(row, { Create: false, Edit: false, Delete: false });
                      user.permissions = { ...user.permissions, [m]: row };
                      changed();
                      if (LIVE) queuePermissionsSave(user, (err) => toast.error(err));
                    }}
                    className={cn("size-4 accent-primary", locked ? "cursor-not-allowed" : "cursor-pointer")}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="flex gap-gutter-xs text-label-sm text-on-surface-variant">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        {locked
          ? "Admins always have full access."
          : "Saved for the new backend. Until then, what this user can do still follows their role."}
      </p>
    </div>
  );
}

const PASSWORD_MIN = 12; // old backend rule

function UserDialog({ editing, onClose, onSaved }: { editing: User | "new" | null; onClose: () => void; onSaved: (u: User, isNew: boolean) => void }) {
  const current = editing && editing !== "new" ? editing : null;
  const isSelf = current?.id === SELF_USER_ID;
  const [show, setShow] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, "Enter the name").max(100, "Keep it under 100 characters"),
        mobile: z.string().min(1, "Enter the mobile number").refine(isMobile, "Enter a 10-digit mobile number"),
        staffId: z
          .string()
          .trim()
          .toUpperCase()
          .refine((v) => v === "" || /^[A-Z][A-Z0-9-]{1,11}$/.test(v), "2–12 letters or digits, starting with a letter (e.g. CNT02)"),
        role: z.enum(ROLES as [Role, ...Role[]]),
        password: current
          ? z.string().refine((v) => v === "" || v.length >= PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters, or leave blank to keep it`)
          : z.string().min(PASSWORD_MIN, `Create a password of at least ${PASSWORD_MIN} characters`),
      }),
    [current],
  );
  type Form = z.infer<typeof schema>;
  const defaults = useMemo<Form>(
    () => ({ name: current?.name ?? "", mobile: current ? mobileText(current.mobile) : "", staffId: current?.staffId ?? "", role: current?.role ?? "Counter", password: "" }),
    [current],
  );
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<Form>({ resolver: zodResolver(schema), values: defaults });
  const role = watch("role");

  const submit = handleSubmit(async (v) => {
    const mobile = normalizeMobile(v.mobile);
    // Users sign in with their mobile, so it must be unique.
    const clash = USERS.find((u) => u.mobile === mobile && u !== current);
    if (clash) return setError("mobile", { message: `This mobile already belongs to ${clash.name}` });
    // Users can also sign in with their Staff ID, so it must be unique too.
    const idClash = v.staffId && USERS.find((u) => u.staffId === v.staffId && u !== current);
    if (idClash) return setError("staffId", { message: `This Staff ID already belongs to ${idClash.name}` });
    if (isSelf && v.role !== "Admin") return setError("role", { message: "Keep your own admin account" });
    if (LIVE) {
      // Backend: POST /action/users.save (the password is stored hashed on the server).
      const permissions = current && current.role === v.role ? current.permissions : defaultPermissions(v.role);
      const u: User = { id: current?.id ?? "", name: v.name, mobile, staffId: v.staffId, role: v.role, permissions };
      try {
        u.id = await saveUserLive(u, !current, v.password);
      } catch (e) {
        return setError("name", { message: e instanceof Error ? e.message : "Could not save" });
      }
      onSaved(u, !current);
    } else if (current) {
      const roleChanged = current.role !== v.role;
      Object.assign(current, { name: v.name, mobile, staffId: v.staffId || current.staffId, role: v.role });
      if (roleChanged) current.permissions = defaultPermissions(v.role);
      changed();
      onSaved(current, false);
    } else {
      const u: User = { id: newId("u"), name: v.name, mobile, staffId: v.staffId, role: v.role, permissions: defaultPermissions(v.role) };
      USERS.push(u);
      changed();
      onSaved(u, true);
    }
  });

  return (
    <Dialog open={!!editing} onClose={onClose} title={`${current ? "Edit" : "Add"} User`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md p-gutter-xl">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="u-name" className={labelClass}>
            Name
            <Required />
          </label>
          <input id="u-name" placeholder="Enter full name" aria-invalid={!!errors.name} aria-describedby="u-name-error" className={fieldClass} {...register("name")} />
          <FieldError id="u-name-error" message={errors.name?.message} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="u-staff-id" className={labelClass}>
            Staff ID
          </label>
          <input
            id="u-staff-id"
            autoComplete="off"
            autoCapitalize="characters"
            placeholder={current ? "" : "Leave blank to get the next one (e.g. CNT02)"}
            aria-invalid={!!errors.staffId}
            aria-describedby="u-staff-id-note"
            className={cn(fieldClass, "font-mono uppercase placeholder:font-sans placeholder:normal-case")}
            {...register("staffId")}
          />
          {errors.staffId ? (
            <FieldError id="u-staff-id-note" message={errors.staffId.message} />
          ) : (
            <span id="u-staff-id-note" className="text-label-sm text-on-surface-variant">
              Signs in with this or the mobile number.
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="u-mobile" className={labelClass}>
              Mobile
              <Required />
            </label>
            <input
              id="u-mobile"
              type="tel"
              inputMode="tel"
              placeholder="+91 98XXX XXXXX"
              aria-invalid={!!errors.mobile}
              aria-describedby="u-mobile-error"
              className={cn(fieldClass, "tabular-nums")}
              {...register("mobile")}
            />
            <FieldError id="u-mobile-error" message={errors.mobile?.message} />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="u-role" className={labelClass}>
              Role
              <Required />
            </label>
            <select id="u-role" aria-invalid={!!errors.role} aria-describedby="u-role-note" className={fieldClass} {...register("role")}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
            {errors.role ? (
              <FieldError id="u-role-note" message={errors.role.message} />
            ) : (
              <span id="u-role-note" className="text-label-sm text-on-surface-variant">
                {isSelf ? "Your own account must stay Admin." : current && role !== current.role ? "Module permissions reset to this role's defaults." : " "}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="u-pass" className={labelClass}>
            {current ? "New Password" : "Password"}
            {!current && <Required />}
          </label>
          <div className="relative">
            <input
              id="u-pass"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              placeholder={current ? "Leave blank to keep the current password" : `At least ${PASSWORD_MIN} characters`}
              aria-invalid={!!errors.password}
              aria-describedby="u-pass-error"
              className={cn(fieldClass, "pr-11")}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
            >
              {show ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
            </button>
          </div>
          <FieldError id="u-pass-error" message={errors.password?.message} />
        </div>
        <DialogFooter onCancel={onClose} />
      </form>
    </Dialog>
  );
}
