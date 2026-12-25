/** Reload /desk after a save (registered by <DeskSync>). */
let refresher: () => Promise<void> = async () => {};

export function setRefresher(fn: () => Promise<void>) {
  refresher = fn;
}

export function refreshDesk() {
  return refresher();
}
