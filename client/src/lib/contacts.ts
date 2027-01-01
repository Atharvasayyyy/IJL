/**
 * Pick a name and mobile number from the phone's contacts (the browser Contact Picker).
 * Works in Chrome on Android. iPhone browsers and desktop browsers don't offer it: check
 * `canPickContact` to decide whether to show the button.
 */
type ContactsApi = {
  select: (props: string[], opts?: { multiple?: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]>;
};

const api = () => (navigator as Navigator & { contacts?: ContactsApi }).contacts;

export const canPickContact = () => typeof navigator !== "undefined" && !!api()?.select;

/** Indian mobile as 10 digits: strips spaces, brackets, dashes, +91 / 91 / a leading 0. */
export const cleanMobile = (raw: string) =>
  raw.replace(/[^\d+]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");

export const CONTACTS_UNSUPPORTED =
  "Picking from the phone's contacts works in Chrome on Android phones. Type the details here instead.";

/**
 * Opens the phone's contact list. Returns the chosen contact, or null when the person closed the
 * list. Throws with CONTACTS_UNSUPPORTED when the browser has no contact picker.
 */
export async function pickContact(): Promise<{ name: string; mobile: string } | null> {
  const contacts = api();
  if (!contacts?.select) throw new Error(CONTACTS_UNSUPPORTED);
  try {
    const [c] = await contacts.select(["name", "tel"], { multiple: false });
    if (!c) return null;
    // A contact can have several numbers: take the first one that is an Indian mobile.
    const numbers = (c.tel ?? []).map(cleanMobile);
    return { name: (c.name?.[0] ?? "").trim(), mobile: numbers.find((n) => /^\d{10}$/.test(n)) ?? numbers[0] ?? "" };
  } catch {
    return null; // closed the list
  }
}
