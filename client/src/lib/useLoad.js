import { useCallback, useEffect, useState } from "react";
import api, { messageOf } from "./api";

// Loads one API path. Pass null to load nothing yet.
export default function useLoad(path) {
  const [state, setState] = useState({ path: null, data: null, error: "" });
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    let active = true;
    api
      .get(path)
      .then((res) => active && setState({ path, data: res.data, error: "" }))
      .catch((error) => active && setState((s) => ({ path, data: s.path === path ? s.data : null, error: messageOf(error) })));
    return () => {
      active = false;
    };
  }, [path, turn]);

  const reload = useCallback(() => setTurn((n) => n + 1), []);
  const setData = useCallback(
    (next) => setState((s) => ({ ...s, data: typeof next === "function" ? next(s.data) : next })),
    [],
  );
  const current = state.path === path;
  return { data: current ? state.data : null, error: current ? state.error : "", reload, setData };
}
