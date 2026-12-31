import { lazy, Suspense, type ComponentType } from "react";
import { later } from "./later.ts";

/** `wake` wakes all sleeping parts of the page. */
const { ended: awake, end: wake } = later();
export { wake };

// Whoever does something before the glass is there does not wait for it.
if (!import.meta.env.SSR) for (const touch of ["scroll", "keydown", "pointerdown"]) addEventListener(touch, () => wake(), { once: true, passive: true });

/** A part of the page that stands as it was written until the glass is there, so that React does not hold the glass up. */
export function asleep(Part: ComponentType) {
  const part = { default: Part };
  // While the page is written, nothing may wait.
  const Later = lazy(() => (import.meta.env.SSR ? ({ then: (done: (ready: typeof part) => void) => done(part) } as Promise<typeof part>) : awake.then(() => part)));
  return () => <Suspense><Later /></Suspense>;
}
