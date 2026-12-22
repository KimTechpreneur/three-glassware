import { useSyncExternalStore, type RefObject } from "react";

function tenTimesASecond(changed: () => void) {
  const timer = setInterval(changed, 100);
  return () => clearInterval(timer);
}

const nothing = () => undefined;

/**
 * Reads a vessel for the page, such as `useVessel(beaker, (b) => Math.round(b.volume))`.
 * Works inside or outside the canvas, and renders only when the number or string you return changes.
 */
export function useVessel<T, V extends string | number | boolean>(vessel: RefObject<T | null>, read: (vessel: T) => V): V | undefined {
  return useSyncExternalStore(tenTimesASecond, () => (vessel.current ? read(vessel.current) : undefined), nothing);
}
