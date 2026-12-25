import { useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { useSession } from "@/auth/useSession";

export function UserMenu() {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${user.name}`}
        className="flex items-center gap-gutter-sm rounded-lg text-left focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-label-md text-on-primary" aria-hidden>
          {user.initials}
        </span>
        <span className="hidden flex-col xl:flex">
          <span className="text-label-md leading-tight text-on-surface">{user.name}</span>
          <span className="text-label-sm text-on-surface-variant">{user.title}</span>
        </span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-[0_2px_10px_rgba(30,42,68,0.12)]">
          <div className="border-b border-outline-variant px-gutter-lg py-gutter-md">
            <div className="text-label-lg text-on-surface">{user.name}</div>
            <div className="text-label-md text-on-surface-variant">{user.title}</div>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={signOut}
            className="flex w-full items-center gap-gutter-sm px-gutter-lg py-gutter-md text-body-md text-on-surface hover:bg-surface-container-low"
          >
            <LogOut className="size-4" aria-hidden />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
