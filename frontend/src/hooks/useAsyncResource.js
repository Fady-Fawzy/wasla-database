// This hook manages asynchronous resource loading, reload triggers, quiet background refreshes and abort cleanup.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { readCached, writeCached } from "../utils/resourceCache";

/** A background refresh is skipped when the data on screen is newer than this. */
const FRESH_FOR_MS = 30_000;

/**
 * `cacheKey` keeps the last result in memory, so a page opened again shows it at once and then loads the
 * newest data behind it. The cache is emptied when the session ends (see resourceCache).
 */
export function useAsyncResource(loader, deps = [], { immediate = true, initialData = null, cacheKey } = {}) {
  const [data, setData] = useState(() => readCached(cacheKey) ?? initialData);
  const [loading, setLoading] = useState(Boolean(immediate));
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  // Callers waiting on a reload. A reload that a newer one supersedes keeps them waiting for the newer one.
  const waitersRef = useRef([]);
  // What a background refresh needs to know, outside React state so a quiet refresh re-renders nothing.
  const latest = useRef({ loader, data, busy: false, loadedAt: 0, refreshing: null });
  latest.current.loader = loader;
  latest.current.data = data;

  // Resolves once the reload it started has finished (it never rejects: the failure is in `error`), so an
  // action can keep its buttons disabled until the screen shows the saved record.
  const reload = useCallback(
    () =>
      new Promise((resolve) => {
        waitersRef.current.push(resolve);
        setVersion((v) => v + 1);
      }),
    [],
  );

  /**
   * Loads the newest data without showing a loading state. The page on screen stays as it is until the
   * data arrives, is not redrawn when nothing changed, and is left alone when the refresh fails.
   */
  const refresh = useCallback(async () => {
    const state = latest.current;
    if (state.busy || state.refreshing || !state.loadedAt || Date.now() - state.loadedAt < FRESH_FOR_MS) return;
    const controller = new AbortController();
    state.refreshing = controller;
    try {
      const result = await state.loader(controller.signal);
      if (controller.signal.aborted) return;
      state.loadedAt = Date.now();
      if (JSON.stringify(result) !== JSON.stringify(state.data)) setData(result);
      setError(null);
    } catch {
      // The person asked for nothing here, so a failed refresh is not reported; the next one tries again.
    } finally {
      if (state.refreshing === controller) state.refreshing = null;
    }
  }, []);

  useEffect(() => {
    if (!immediate) return undefined;
    const controller = new AbortController();
    const state = latest.current;
    const settle = (outcome) => {
      const waiting = waitersRef.current;
      waitersRef.current = [];
      waiting.forEach((resolve) => resolve(outcome));
    };
    // A refresh that started before a change was saved must not put the old data back.
    state.refreshing?.abort();
    state.refreshing = null;
    state.busy = true;
    setLoading(true);
    setError(null);
    const cached = readCached(cacheKey);
    if (cached) setData(cached);
    Promise.resolve(loader(controller.signal))
      .then((result) => {
        if (!controller.signal.aborted) {
          state.busy = false;
          state.loadedAt = Date.now();
          writeCached(cacheKey, result);
          setData(result);
          setLoading(false);
          settle({ ok: true });
        }
      })
      .catch((problem) => {
        if (!controller.signal.aborted && problem?.name !== "AbortError") {
          state.busy = false;
          setError(problem);
          setLoading(false);
          settle({ ok: false, error: problem });
        }
      });
    return () => {
      controller.abort();
      state.refreshing?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [immediate, version, cacheKey, ...deps]);

  return { data, loading, error, reload, refresh, setData };
}

/** Keeps a workspace current: refreshes it quietly when the person opens another page or returns to the tab. */
export function useBackgroundRefresh({ refresh }) {
  const { pathname } = useLocation();
  useEffect(() => {
    refresh();
  }, [pathname, refresh]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);
}
