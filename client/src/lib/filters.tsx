import { MOCK_NOW } from "@/mocks/session";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * Global top-bar filters (date range + search text), shared by all pages.
 * The old backend has no server-side filtering: pages filter the /desk orders in the browser.
 */
export interface DateRange {
  /** "YYYY-MM-DD" or "" */
  from: string;
  to: string;
  /** Which date the range applies to */
  basis: "due" | "at";
}

interface Filters {
  range: DateRange;
  setRange: (r: DateRange) => void;
  search: string;
  setSearch: (s: string) => void;
  /** Top-bar working date "YYYY-MM-DD" (the dashboard counts "due soon" from here). */
  day: string;
  setDay: (d: string) => void;
}

const FiltersContext = createContext<Filters | null>(null);

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<DateRange>({ from: "", to: "", basis: "due" });
  const [search, setSearch] = useState("");
  // TODO: new backend — start from the server date (old backend: desk.at). Mock data is built around MOCK_NOW.
  const [day, setDay] = useState(MOCK_NOW.slice(0, 10));
  const value = useMemo(() => ({ range, setRange, search, setSearch, day, setDay }), [range, search, day]);
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

export function useFilters() {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error("useFilters must be used inside <FiltersProvider>");
  return ctx;
}

/** True if a "YYYY-MM-DDTHH:mm" stamp falls in the range (inclusive, by date). */
export function inRange(stamp: string, r: DateRange) {
  const d = stamp.slice(0, 10);
  return (!r.from || d >= r.from) && (!r.to || d <= r.to);
}
