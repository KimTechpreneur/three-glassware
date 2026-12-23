import { useSyncExternalStore } from "react";
import { LIQUIDS, type Liquid } from "@/content/liquids.ts";
import type { Room } from "@/content/rooms.ts";

export type Theme = "light" | "dark";
type Look = { theme: Theme; liquid: Liquid; room: Room };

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
export const useRoom = () => useLook("room", "studio");

export function setLook(look: Partial<Look>) {
  Object.assign(page(), look);
  Object.assign(localStorage, look);
}

/** Changes the theme, and lets the new one run over the page from the middle outwards. */
export function sweep(theme: Theme) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return setLook({ theme });
  document.documentElement.toggleAttribute("data-sweep", true);
  void document.startViewTransition(() => setLook({ theme })).finished.finally(() => document.documentElement.removeAttribute("data-sweep"));
}

/** The colour of a liquid in a theme. */
export const fillOf = (liquid: Liquid, theme: Theme) => LIQUIDS[liquid][theme];
