/**
 * "Export Excel": downloads the report table as CSV, which Excel opens directly.
 * TODO: new backend — real .xlsx export if wanted (the old backend has none).
 */
/**
 * One CSV cell. Text that starts with = + - @ (or tab / carriage return) gets a leading ' so
 * Excel shows it as text instead of running it as a formula (CSV injection, e.g. a customer
 * named =HYPERLINK(…)). Numbers stay numbers.
 */
export function csvCell(v: string | number) {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const text = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  // BOM so Excel reads ₹ and other UTF-8 text correctly.
  const blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
