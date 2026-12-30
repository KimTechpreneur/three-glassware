import { cn } from "@/lib/utils.ts";

/** "Copy" that turns into "Copied" without changing its width. */
export function CopyLabel({ copied }: { copied: boolean }) {
  const word = "col-start-1 row-start-1 transition duration-240";
  return (
    <span className="grid overflow-hidden text-center" aria-live="polite">
      <span aria-hidden={copied} className={cn(word, copied && "-translate-y-full opacity-0")}>Copy</span>
      <span aria-hidden={!copied} className={cn(word, !copied && "translate-y-full opacity-0")}>Copied</span>
    </span>
  );
}
