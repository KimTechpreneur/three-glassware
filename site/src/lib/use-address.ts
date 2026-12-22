import { useEffect } from "react";

/** Keeps values in the address, so that a link shows what the visitor sees. `restore` gets the ones a visitor arrives with. */
export function useAddress(values: Record<string, string>, restore: (values: URLSearchParams) => void) {
  const query = new URLSearchParams(values).toString();
  // Runs once, and the page has to be drawn before it can change.
  useEffect(() => restore(new URLSearchParams(location.search)), []);
  useEffect(() => {
    // Browsers allow few changes of the address in a short time.
    const timer = setTimeout(() => history.replaceState(null, "", `?${query}`), 400);
    return () => clearTimeout(timer);
  }, [query]);
}
