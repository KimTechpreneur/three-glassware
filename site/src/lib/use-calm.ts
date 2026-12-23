import { useSyncExternalStore } from "react";

const query = () => matchMedia("(prefers-reduced-motion: reduce)");

const watch = (changed: () => void) => {
  const calm = query();
  calm.addEventListener("change", changed);
  return () => calm.removeEventListener("change", changed);
};

/** True for people who turned motion off in their system. */
export const useCalm = () => useSyncExternalStore(watch, () => query().matches, () => false);
