import { useContext, useEffect, useRef, useState } from "react";
import { fillOf, useLiquid, useTheme } from "@/lib/look.ts";
import type { Rail as RailAct } from "@/stage/acts/rail.ts";
import { StageContext } from "@/stage/open-stage.ts";
import type { Stop } from "@/stage/path.ts";
import { FlatRail } from "./flat-rail.tsx";

/** Attributes for a section: what the burette reads when the section fills the screen, and how far down the surface sits then, from 0 to 1. */
export const stop = (reading: number, at = 0.5) => ({ "data-reading": reading, "data-at": at });

/** When the words stand beside the burette, as for `lg` in the style sheet. */
const BESIDE = "(min-width: 62.5rem) or ((min-width: 43.75rem) and (max-height: 35rem))";

/** Reads the stops from the sections on the page. */
function findStops(): Stop[] {
  const { innerWidth: wide, innerHeight: tall } = window, phone = wide < 700, beside = !phone && matchMedia(BESIDE).matches;
  const scale = phone ? 2600 : beside ? 4600 : 3600, x = phone ? 40 : beside ? document.documentElement.clientWidth / 2 : 76;
  const stops = [...document.querySelectorAll<HTMLElement>("[data-reading]")].map((section) => ({
    top: section.getBoundingClientRect().top + scrollY, reading: Number(section.dataset.reading), scale, x, below: (Number(section.dataset.at) - 0.5) * tall,
  }));
  // The first screen leaves room for the beaker above the tube.
  Object.assign(stops[0], phone ? { scale: 2250, below: 365 - tall / 2 } : beside ? { scale: Math.min(5.1 * tall, 4.2 * wide), below: 0.29 * tall } : { below: 0.12 * tall });
  // The end shows the flask on the bench instead of the surface. On small screens the tube makes room for it, while its section is still empty.
  const last = stops[stops.length - 1], end = document.documentElement.scrollHeight - tall;
  const bench = beside ? tall - 84 : document.querySelector("[data-bench]")!.getBoundingClientRect().top + scrollY - end - 24;
  Object.assign(last, { top: end, below: bench - tall / 2, scale: phone ? Math.min(1700, 2.1 * tall) : 2.6 * tall }, !beside && { x: wide - (phone ? 88 : 190), slide: [last.top - 0.15 * tall, end - 0.55 * tall] });
  return stops;
}

/** The burette that runs behind the whole page. `onAct` must stay the same function. */
export function Rail({ onAct }: { onAct: (act: RailAct) => void }) {
  const box = useRef<HTMLDivElement>(null), act = useRef<RailAct>(null), stage = useContext(StageContext);
  const colour = fillOf(useLiquid(), useTheme()), wanted = useRef(colour), [flat, setFlat] = useState(false);

  useEffect(() => {
    wanted.current = colour;
    if (act.current) act.current.colour = colour;
  }, [colour]);

  useEffect(() => {
    let hide: (() => void) | undefined, gone = false;
    const watcher = new ResizeObserver(() => act.current?.follow(findStops()));
    const aim = ({ pointerType, clientX, clientY }: PointerEvent) => {
      if (pointerType === "mouse") act.current?.aim((clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1);
    };
    addEventListener("pointermove", aim, { passive: true });
    stage?.then((open) => {
      if (gone) return;
      if (!open) return setFlat(true);
      hide = open.show(box.current!, async () => {
        const { Rail } = await import("@/stage/acts/rail.ts");
        act.current = new Rail(findStops());
        act.current.colour = wanted.current;
        watcher.observe(document.body);
        onAct(act.current);
        return act.current;
      });
    });
    return () => {
      gone = true;
      removeEventListener("pointermove", aim);
      watcher.disconnect();
      hide?.();
    };
  }, [stage, onAct]);

  return <div ref={box} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh">{flat && <FlatRail find={findStops} />}</div>;
}
