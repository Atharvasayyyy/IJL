import { useEffect } from "react";

/**
 * Phones show tables marked `className="stack …"` as cards (see index.css). Each cell then needs
 * its column name: this copies the header text into every cell's `data-label`, and keeps doing so
 * as rows change. Mounted once in AppLayout, so every page and the order drawer are covered.
 */
export function useStackedTables() {
  useEffect(() => {
    let frame = 0;
    const label = () => {
      frame = 0;
      for (const table of document.querySelectorAll<HTMLTableElement>("table.stack")) {
        const heads = [...table.querySelectorAll<HTMLTableCellElement>("thead tr:first-child > th")];
        // Header text without screen-reader-only words ("Open", "Actions" icons stay unlabelled).
        const names = heads.map((th) => (th.querySelector(".sr-only") && th.textContent === th.querySelector(".sr-only")?.textContent ? "" : (th.textContent || "").replace(/\s+/g, " ").trim()));
        for (const row of table.querySelectorAll<HTMLTableRowElement>("tbody tr, tfoot tr")) {
          let col = 0;
          for (const cell of row.cells) {
            const name = names[col] ?? "";
            if (cell.dataset.label !== name) cell.dataset.label = name;
            col += cell.colSpan || 1;
          }
        }
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(label);
    };
    schedule();
    const watcher = new MutationObserver(schedule);
    watcher.observe(document.body, { childList: true, subtree: true });
    return () => {
      watcher.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}
