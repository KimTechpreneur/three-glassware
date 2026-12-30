import { useState, type ReactNode } from "react";
import { later } from "@/lib/later.ts";
import { openStage, StageContext } from "@/stage/open-stage.ts";

/** Puts one canvas behind the whole page for every `View` in `children`. */
export function StageProvider({ children }: { children: ReactNode }) {
  // It is there from the first render on. A new value later would make React wake the whole page at once.
  const [{ stage, start }] = useState(() => {
    const { ended, end } = later<HTMLCanvasElement | null>();
    return { stage: ended.then((canvas) => openStage(canvas!)), start: end };
  });
  return (
    <StageContext value={stage}>
      <canvas ref={start} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-lvh w-full" />
      <div className="relative">{children}</div>
    </StageContext>
  );
}
