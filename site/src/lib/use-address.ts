import { useEffect, useState } from "react";

/** Keeps what a visitor changed in the address, so that a link shows what they see. `restore` gets the values that somebody arrives with. */
export function useAddress(values: Record<string, string>, restore: (values: URLSearchParams) => void) {
  const [start] = useState(values), query = new URLSearchParams(Object.entries(values).filter(([name, value]) => value !== start[name])).toString();
  // Runs once, and the page has to be drawn before it can change.
  useEffect(() => restore(new URLSearchParams(location.search)), []);
  useEffect(() => {
    // Browsers allow few changes of the address in a short time.
    const timer = setTimeout(() => history.replaceState(null, "", (query && `?${query}`) || location.pathname), 400);
    return () => clearTimeout(timer);
  }, [query]);
}
