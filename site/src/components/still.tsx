import { to } from "@/lib/base.ts";
import { cn } from "@/lib/utils.ts";

const THEMES = ["light", "dark"] as const;

/** A picture from `public/stills` in the theme of its place on the page. The other one is never loaded. */
export const Still = ({ name, className }: { name: string; className?: string }) => THEMES.map((theme) => (
  <img
    key={theme} src={to(`stills/${name}-${theme}.webp`)} alt="" loading="lazy" decoding="async" draggable={false}
    style={{ display: `var(--in-${theme})` }} className={cn("absolute inset-0 size-full object-cover", className)}
  />
));
