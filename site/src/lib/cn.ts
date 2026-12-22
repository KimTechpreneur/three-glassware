import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our text sizes have names of their own, which would pass for colours.
const merge = extendTailwindMerge({ extend: { theme: { text: ["ending", "display", "item", "title", "heading", "number", "lead", "body", "small", "code"] } } });

/** Joins class names. Later ones win over earlier ones that set the same thing. */
export const cn = (...names: ClassValue[]) => merge(clsx(names));
