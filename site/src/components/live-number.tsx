import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils.ts";
import type { Act } from "@/stage/act.ts";

interface Props<A extends Act> {
  act: A | undefined;
  read: (act: A) => number;
  digits: number;
  /** What to show before the act plays. */
  start: number;
  className?: string;
}

/** A number that follows the glass. It is written straight to the page, so sixty changes a second cost nothing. */
export function LiveNumber<A extends Act>({ act, read, digits, start, className }: Props<A>) {
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!act) return;
    // It writes after all others have read, so the browser lays out the page once.
    const write = () => queueMicrotask(() => {
      const now = Math.abs(read(act)).toFixed(digits);
      if (text.current && text.current.textContent !== now) text.current.textContent = now;
    });
    act.addEventListener("frame", write);
    return () => act.removeEventListener("frame", write);
  }, [act]);
  return <span ref={text} className={cn("tabular-nums", className)}>{start.toFixed(digits)}</span>;
}
