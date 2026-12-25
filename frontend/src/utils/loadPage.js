// Loads a page's code. A release replaces the site's files, so a tab opened before it asks for files that no
// longer exist: reload that tab once to pick up the new release instead of showing an error.
const STORAGE_KEY = "wasla.reloadedAt";
const RETRY_AFTER_MS = 60_000;
let reloading = false;

/** True once a minute at most, so a file that is really missing can't reload the page forever. */
function mayReload() {
  if (navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(STORAGE_KEY));
    if (Date.now() - last < RETRY_AFTER_MS) return false;
    sessionStorage.setItem(STORAGE_KEY, String(Date.now()));
    return true;
  } catch {
    // Without storage there is no way to tell a first reload from a tenth.
    return false;
  }
}

/** Wraps a dynamic import: `loadPage(() => import("./Page"))`. */
export function loadPage(load) {
  return () =>
    load().catch((error) => {
      // Several files usually go missing together; the first one reloads for all of them.
      if (!reloading) {
        if (!mayReload()) throw error;
        reloading = true;
        window.location.reload();
      }
      // Stay in the loading state until the reload takes over.
      return new Promise(() => {});
    });
}
