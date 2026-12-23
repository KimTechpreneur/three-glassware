import { to } from "@/lib/base.ts";
import { cn } from "@/lib/utils.ts";

const THEMES = ["light", "dark"] as const;

/** A picture from `public/stills` in the theme of its place on the page. The other one is never loaded. It fits the height, as the camera of an act does. */
export const Still = ({ name, className }: { name: string; className?: string }) => THEMES.map((theme) => (
  <img
    key={theme} src={to(`stills/${name}-${theme}.webp`)} alt="" loading="lazy" decoding="async" draggable={false}
    style={{ display: `var(--in-${theme})` }} className={cn("absolute inset-y-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2", className)}
  />
));
