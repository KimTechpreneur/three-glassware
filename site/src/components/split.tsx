import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Theme } from "@/lib/look.ts";
import { cn } from "@/lib/utils.ts";

const STEP: Record<string, number> = { ArrowLeft: -0.05, ArrowRight: 0.05, Home: -1, End: 1 };

interface Props {
  /** Where the line stands, from 0 to 1. */
  share: number;
  onShare: (share: number) => void;
  /** Draws the same scene for each theme. It has to fill the whole width, and the line cuts it. */
  children: (theme: Theme) => ReactNode;
  className?: string;
}

/** One scene on a light and on a dark ground, with a line between them to drag. */
export function Split({ share, onShare, children, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const move = (to: number) => onShare(Math.min(0.97, Math.max(0.03, to)));
  const drag = ({ buttons, clientX }: PointerEvent) => {
    const { left, width } = box.current!.getBoundingClientRect();
    if (buttons) move((clientX - left) / width);
  };
  const press = (event: KeyboardEvent) => {
    if (!(event.key in STEP)) return;
    event.preventDefault();
    move(share + STEP[event.key]);
  };
  const half = (theme: Theme, wide: number) => (
    <div data-theme={theme} data-crop style={{ width: `${wide * 100}%` }} className={cn("absolute inset-y-0 overflow-hidden text-ink not-has-data-live:bg-page", theme === "light" ? "left-0" : "right-0")}>
      <div style={{ width: `${100 / wide}%` }} className={cn("absolute inset-y-0", theme === "light" ? "left-0" : "right-0")}>{children(theme)}</div>
    </div>
  );
  return (
    <div ref={box} data-split className={cn("relative overflow-hidden", className)}>
      {half("light", share)}
      {half("dark", 1 - share)}
      <div
        role="slider" tabIndex={0} aria-label="Move the line between light and dark" aria-valuemin={3} aria-valuemax={97} aria-valuenow={Math.round(share * 100)}
        aria-valuetext={`${Math.round(share * 100)} percent bright field`}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)} onPointerMove={drag} onKeyDown={press}
        style={{ left: `${share * 100}%` }}
        className="group/line absolute inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize touch-pan-y before:absolute before:inset-y-0 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-white before:mix-blend-difference focus-visible:outline-none"
      >
        <span className="absolute bottom-10 left-1/2 grid size-11 -translate-x-1/2 place-items-center rounded-full border-[2.5px] border-ink bg-page text-ink transition-transform group-hover/line:scale-110 group-focus-visible/line:outline-2 group-focus-visible/line:outline-offset-3 group-focus-visible/line:outline-ink group-active/line:scale-110">
          <svg viewBox="0 0 20 20" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M7 5 2.5 10 7 15M13 5l4.5 5-4.5 5" /></svg>
        </span>
      </div>
    </div>
  );
}
