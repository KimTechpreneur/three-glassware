import { useEffect, useRef, useState, type ReactNode } from "react";
import { openStage, StageContext, type Opening } from "@/stage/open-stage.ts";

/** Puts one canvas behind the whole page for every `View` in `children`. */
export function StageProvider({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), [stage, setStage] = useState<Opening>();
  useEffect(() => setStage(openStage(canvas.current!)), []);
  return (
    <StageContext value={stage}>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-lvh w-full" />
      <div className="relative">{children}</div>
    </StageContext>
  );
}
