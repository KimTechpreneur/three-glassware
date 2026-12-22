import { useSyncExternalStore } from "react";
import { LIQUIDS, type Liquid } from "@/content/liquids.ts";

export type Theme = "light" | "dark";
type Look = { theme: Theme; liquid: Liquid };

const page = () => document.documentElement.dataset as Partial<Look>;

/** Follows a choice that is kept on the page itself, where the style sheet and the stage see it too. */
function useLook<Key extends keyof Look>(key: Key, start: Look[Key]) {
  const watch = (changed: () => void) => {
    const watcher = new MutationObserver(changed);
    watcher.observe(document.documentElement, { attributeFilter: [`data-${key}`] });
    return () => watcher.disconnect();
  };
  return useSyncExternalStore(watch, () => page()[key] as Look[Key] ?? start, () => start);
}

export const useTheme = () => useLook("theme", "dark");
export const useLiquid = () => useLook("liquid", "pink");

export function setLook(look: Partial<Look>) {
  Object.assign(page(), look);
  Object.assign(localStorage, look);
}

/** The colour of a liquid in a theme. */
export const fillOf = (liquid: Liquid, theme: Theme) => LIQUIDS[liquid][theme];
