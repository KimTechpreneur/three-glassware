import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Joins class names, and lets later ones win over earlier ones. */
export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));
