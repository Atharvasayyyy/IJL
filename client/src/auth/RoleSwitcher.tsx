import { Eye } from "lucide-react";
import { ROLES, type Role } from "@/api";
import { Select } from "@/components/ui";
import { useAuth } from "./useAuth";

/** Demo mode only: switch the role the app is previewed as. */
export function RoleSwitcher({ className }: { className?: string }) {
  const { demo, role, previewAs } = useAuth();
  if (!demo || !role) return null;
  return (
    <label className={className}>
      <span className="sr-only">Preview as role</span>
      <div className="flex items-center gap-2">
        <Eye className="hidden size-4 text-gold-600 sm:block" aria-hidden />
        <Select
          aria-label="Preview as role"
          value={role}
          onChange={(e) => previewAs(e.target.value as Role)}
          options={ROLES.map((r) => ({ value: r, label: r + " view" }))}
          className="w-36"
        />
      </div>
    </label>
  );
}
