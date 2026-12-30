import { useSyncExternalStore } from "react";
import type { Act } from "@/stage/act.ts";

/** Follows a value of an act and draws the component again when it changes. Read a rounded one, or it draws with every frame. */
export function useLive<A extends Act, Value extends string | number>(act: A | undefined, read: (act: A) => Value, start: Value) {
  const watch = (changed: () => void) => {
    act?.addEventListener("frame", changed);
    return () => act?.removeEventListener("frame", changed);
  };
  return useSyncExternalStore(watch, () => (act ? read(act) : start), () => start);
}
