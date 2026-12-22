import { setLook, useTheme } from "@/lib/look.ts";
import { MoonIcon, SunIcon } from "./icons.tsx";
import { Button } from "./ui/button.tsx";

export function ThemeSwitch({ className }: { className?: string }) {
  const theme = useTheme(), other = theme === "dark" ? "light" : "dark", label = `Switch to ${other === "dark" ? "dark" : "bright"} field`;
  return (
    <Button kind="bare" size="icon" aria-label={label} title={label} className={className} onClick={() => setLook({ theme: other })}>
      {/* The style sheet picks the icon, so the written page is right for both themes. */}
      <SunIcon className="[[data-theme=light]_&]:hidden" />
      <MoonIcon className="[[data-theme=dark]_&]:hidden" />
    </Button>
  );
}
