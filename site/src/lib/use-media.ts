import { useSyncExternalStore } from "react";

/** When the words stand beside the burette, as for `lg` in the style sheet. */
export const BESIDE = "(min-width: 62.5rem) or ((min-width: 43.75rem) and (max-height: 35rem))";
/** More room than on a phone, as for `md` in the style sheet. */
export const WIDE = "(min-width: 43.75rem)";
/** Room for all ready scenes side by side, as for `wide` in the style sheet. */
export const ROW = "(min-width: 80rem)";
const CALM = "(prefers-reduced-motion: reduce)";

/** Whether a media query is true. It says no while the page is made. */
export function useMedia(query: string) {
  const watch = (changed: () => void) => {
    const media = matchMedia(query);
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  };
  return useSyncExternalStore(watch, () => matchMedia(query).matches, () => false);
}

export const useBeside = () => useMedia(BESIDE);
/** True for people who turned motion off in their system. */
export const useCalm = () => useMedia(CALM);
