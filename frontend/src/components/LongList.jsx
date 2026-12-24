import { useState } from "react";

const STEP = 100;

/**
 * Shows a long list 100 rows at a time, so its page opens at once. `resetKey` is what the list is filtered by:
 * when it changes, the list starts from its first rows again.
 */
export function useLongList(rows, resetKey = "") {
  const [state, setState] = useState({ key: resetKey, limit: STEP });
  const limit = state.key === resetKey ? state.limit : STEP;
  const left = rows.length - limit;
  const more = left > 0 && (
    <div className="ad-detail-body">
      <p className="ad-empty" role="status">Showing {limit} of {rows.length}</p>
      <button type="button" className="ad-secondary" onClick={() => setState({ key: resetKey, limit: limit + STEP })}>
        Show {Math.min(STEP, left)} more
      </button>
    </div>
  );
  return { shown: rows.slice(0, limit), more };
}
