import { useEffect, useRef } from "react";
import type { Rail } from "@/stage/acts/rail.ts";
import { LiveNumber } from "./live-number.tsx";

/** What the burette reads, written beside its surface. It is large on the first screen and small further down. */
export function Gauge({ rail }: { rail: Rail | undefined }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!rail) return;
    const follow = () => {
      box.current!.style.transform = `translate(${rail.surface.x}px, ${rail.surface.y}px)`;
      box.current!.dataset.first = String(scrollY < innerHeight * 0.1);
      // The last screen has the same number in large, a card hides the tube, and between two themes no colour can be read.
      const { y } = rail.surface, hidden = rail.reading > 47 || [...document.querySelectorAll(".card, [data-split]")].some((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return y > top - 20 && y < bottom + 20;
      });
      box.current!.style.opacity = hidden ? "0" : "1";
    };
    rail.addEventListener("frame", follow);
    return () => rail.removeEventListener("frame", follow);
  }, [rail]);
  return (
    <div ref={box} aria-hidden data-first="true" className="group/gauge pointer-events-none fixed top-0 left-0 hidden opacity-0 transition-opacity duration-240 lg:block">
      <p className="absolute left-9 origin-left -translate-y-1/2 text-small whitespace-nowrap transition-[font-size,left] duration-240 group-data-[first=true]/gauge:left-11 group-data-[first=true]/gauge:text-[3.5rem] group-data-[first=true]/gauge:font-medium">
        <LiveNumber act={rail} read={(act) => act.reading} digits={2} start={0} />
        <span className="opacity-0 transition-opacity group-data-[first=true]/gauge:opacity-100"> mL</span>
      </p>
      <p className="absolute top-9 left-11 whitespace-nowrap text-soft opacity-0 transition-opacity group-data-[first=true]/gauge:opacity-100">Scroll to open the tap</p>
    </div>
  );
}
