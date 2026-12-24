// Results of pages that load their own data, kept in memory only: never written to the browser's storage,
// and emptied whenever the signed-in person changes.
const results = new Map();

export const readCached = (key) => (key ? results.get(key) : undefined);

export function writeCached(key, result) {
  if (key) results.set(key, result);
}

export const clearResourceCache = () => results.clear();
