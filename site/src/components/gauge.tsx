import { useEffect, useRef } from "react";
import { LiveNumber } from "./live-number.tsx";
import { useRail } from "./rail.tsx";

/** What the burette reads, written beside its surface. It is large on the first screen and small further down. On small screens it is a tag on the tube, as the words stand too close. */
export function Gauge() {
  const box = useRef<HTMLDivElement>(null), rail = useRail();
  useEffect(() => {
    if (!rail) return;
    // Looked up again when the page changes its size, or when one was swapped for another.
    let cards: Element[] = [];
    const find = () => { cards = [...document.querySelectorAll(".card, [data-crop], [data-split]")]; };
    const watcher = new ResizeObserver(find);
    const follow = () => {
      if (!cards.every((card) => card.isConnected)) find();
      // The last screen has the same number in large, a card hides the tube, and between two themes no colour can be read.
      const { x, y } = rail.surface, hidden = rail.reading > 47 || cards.some((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return y > top - 20 && y < bottom + 20;
      });
      Object.assign(box.current!.style, { transform: `translate(${x}px, ${y}px)`, opacity: hidden ? "0" : "1" });
      box.current!.dataset.first = String(scrollY < innerHeight * 0.1);
    };
    watcher.observe(document.body);
    rail.addEventListener("frame", follow);
    return () => {
      watcher.disconnect();
      rail.removeEventListener("frame", follow);
    };
  }, [rail]);
  return (
    <div ref={box} aria-hidden data-first="true" className="group/gauge pointer-events-none fixed top-0 left-0 opacity-0 transition-opacity duration-240">
      <p className="absolute bottom-2 -translate-x-1/2 rounded-s border border-line bg-raised px-1 py-px text-[0.8125rem] font-medium whitespace-nowrap lg:hidden">
        <LiveNumber act={rail} read={(act) => act.reading} digits={2} start={0} />&nbsp;mL
      </p>
      <p className="absolute left-9 hidden origin-left -translate-y-1/2 text-small whitespace-nowrap transition-[font-size,left] duration-240 group-data-[first=true]/gauge:left-11 group-data-[first=true]/gauge:text-[3.5rem] group-data-[first=true]/gauge:font-medium lg:block">
        <LiveNumber act={rail} read={(act) => act.reading} digits={2} start={0} />
        <span className="opacity-0 transition-opacity group-data-[first=true]/gauge:opacity-100"> mL</span>
      </p>
      <p className="absolute top-9 left-11 hidden whitespace-nowrap text-soft opacity-0 transition-opacity group-data-[first=true]/gauge:opacity-100 lg:block">Scroll to open the tap</p>
    </div>
  );
}
