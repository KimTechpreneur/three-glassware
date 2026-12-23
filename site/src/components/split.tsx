import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

const STEP: Record<string, number> = { ArrowLeft: -0.05, ArrowRight: 0.05, Home: -1, End: 1 };

interface Props {
  /** Draws the same scene for each theme. It has to fill the whole width, and the line cuts it. */
  children: (theme: "light" | "dark") => ReactNode;
  className?: string;
}

/** One scene on a light and on a dark ground, with a line between them to drag. */
export function Split({ children, className }: Props) {
  const [share, setShare] = useState(0.5), box = useRef<HTMLDivElement>(null);
  const move = (to: number) => setShare(Math.min(0.96, Math.max(0.04, to)));
  const drag = ({ buttons, clientX }: PointerEvent) => {
    const { left, width } = box.current!.getBoundingClientRect();
    if (buttons) move((clientX - left) / width);
  };
  const press = (event: KeyboardEvent) => {
    if (!(event.key in STEP)) return;
    event.preventDefault();
    move(share + STEP[event.key]);
  };
  const half = (theme: "light" | "dark", edges: { left: string; right: string }) => (
    <div data-theme={theme} data-crop style={edges} className="absolute inset-y-0 overflow-hidden text-ink">
      <div style={{ width: `${100 / (1 - parseFloat(edges.left) / 100 - parseFloat(edges.right) / 100)}%` }} className={cn("absolute inset-y-0", theme === "light" ? "left-0" : "right-0")}>
        {children(theme)}
      </div>
    </div>
  );
  const at = `${share * 100}%`;
  return (
    <div ref={box} className={cn("relative overflow-hidden", className)}>
      {half("light", { left: "0%", right: `${(1 - share) * 100}%` })}
      {half("dark", { left: at, right: "0%" })}
      <div className="pointer-events-none absolute inset-0 rounded-l border border-line shadow-[0_0_0_2rem_var(--page)]" />
      <div
        role="slider" tabIndex={0} aria-label="Move the line between light and dark" aria-valuemin={4} aria-valuemax={96} aria-valuenow={Math.round(share * 100)}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)} onPointerMove={drag} onKeyDown={press}
        style={{ left: at }}
        className="absolute inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize touch-pan-y before:absolute before:inset-y-0 before:left-1/2 before:w-0.5 before:-translate-x-1/2 before:bg-white before:mix-blend-difference after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2 after:rounded-full after:border-[2.5px] after:border-ink after:bg-page"
      />
    </div>
  );
}
