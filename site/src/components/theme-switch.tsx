import { sweep, useTheme } from "@/lib/look.ts";
import { MoonIcon, SunIcon } from "./icons.tsx";
import { Button } from "./ui/button.tsx";

export function ThemeSwitch({ className }: { className?: string }) {
  const theme = useTheme(), other = theme === "dark" ? "light" : "dark", label = `Switch to ${other === "dark" ? "dark" : "bright"} field`;
  return (
    <Button kind="bare" size="icon" aria-label={label} title={label} className={className} onClick={() => sweep(other)}>
      {/* The style sheet picks the icon, so the written page is right for both themes. */}
      <SunIcon className="[display:var(--in-dark)]" />
      <MoonIcon className="[display:var(--in-light)]" />
    </Button>
  );
}
