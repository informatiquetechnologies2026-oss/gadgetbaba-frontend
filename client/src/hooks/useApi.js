import { useCallback, useEffect, useState } from "react";

// Loads a GET endpoint. `key` should change whenever the request should rerun.
export function useApi(load, key, { enabled = true } = {}) {
  const [state, setState] = useState({ loading: enabled, error: "", data: null, meta: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState({ loading: false, error: "", data: null, meta: null });
      return undefined;
    }
    let live = true;
    setState((current) => ({ ...current, loading: true, error: "" }));
    load()
      .then((result) => live && setState({ loading: false, error: "", data: result?.data ?? null, meta: result?.meta ?? null }))
      .catch((error) => live && setState({ loading: false, error: error.message || "Could not load data.", data: null, meta: null }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick, enabled]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  return { ...state, reload };
}

// Filter state for paginated lists: changing a filter goes back to page 1.
export function useFilters(initial) {
  const [filters, setFilters] = useState({ page: 1, limit: 20, ...initial });
  const set = useCallback((key, value) => setFilters((current) => ({ ...current, [key]: value, page: key === "page" ? value : 1 })), []);
  return [filters, set];
}
