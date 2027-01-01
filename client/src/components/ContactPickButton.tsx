import { useState } from "react";
import { BookUser } from "lucide-react";
import { cn } from "@/lib/cn";
import { CONTACTS_UNSUPPORTED, pickContact } from "@/lib/contacts";

/**
 * "Pick from Contacts": fills a name and mobile number from the phone's contact list
 * (Chrome on Android). Where the browser has no contact list (iPhone, computers) it says so
 * under the button instead.
 */
export function ContactPickButton({ onPick, className }: { onPick: (c: { name: string; mobile: string }) => void; className?: string }) {
  const [note, setNote] = useState("");
  const pick = async () => {
    setNote("");
    try {
      const c = await pickContact();
      if (c) onPick(c);
    } catch {
      setNote(CONTACTS_UNSUPPORTED);
    }
  };
  return (
    <div className={cn("flex flex-col gap-gutter-xs", className)}>
      <button
        type="button"
        onClick={pick}
        className="inline-flex h-11 items-center justify-center gap-gutter-xs self-start rounded-lg border border-outline-variant bg-surface-container px-gutter-md text-label-lg text-on-surface hover:bg-outline-variant/40"
      >
        <BookUser className="size-[18px]" aria-hidden />
        Pick from Contacts
      </button>
      {note && (
        <span role="status" className="text-label-sm text-on-surface-variant">
          {note}
        </span>
      )}
    </div>
  );
}
