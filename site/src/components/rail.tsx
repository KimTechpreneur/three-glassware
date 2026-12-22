import { useContext, useEffect, useRef } from "react";
import { fillOf, useLiquid, useTheme } from "@/lib/look.ts";
import type { Rail as RailAct, Stop } from "@/stage/acts/rail.ts";
import { StageContext } from "@/stage/open-stage.ts";

/** Attributes for a section: what the burette reads when the section fills the screen, and how far down the surface sits then, from 0 to 1. */
export const stop = (reading: number, at = 0.5) => ({ "data-reading": reading, "data-at": at });

/** Reads the stops from the sections on the page. */
function findStops(): Stop[] {
  const { innerWidth: wide, innerHeight: tall } = window, phone = wide < 700, tablet = !phone && wide < 1000;
  const scale = phone ? 2600 : tablet ? 3600 : 4600, x = phone ? 40 : tablet ? 76 : document.documentElement.clientWidth / 2;
  const stops = [...document.querySelectorAll<HTMLElement>("[data-reading]")].map((section) => ({
    top: section.getBoundingClientRect().top + scrollY, reading: Number(section.dataset.reading), scale, x, below: (Number(section.dataset.at) - 0.5) * tall,
  }));
  // The first screen leaves room for the beaker above the tube.
  stops[0].below = phone ? 330 - tall / 2 : (tablet ? 0.12 : 0.29) * tall;
  const last = stops[stops.length - 1];
  // The end shows the flask on the bench instead of the surface.
  Object.assign(last, {
    top: document.documentElement.scrollHeight - tall, scale: phone ? 1700 : 2350, x: phone ? wide - 93 : x, below: tall / 2 - (phone ? 196 : 84),
  });
  return stops;
}

/** The burette that runs behind the whole page. `onAct` must stay the same function. */
export function Rail({ onAct }: { onAct: (act: RailAct) => void }) {
  const box = useRef<HTMLDivElement>(null), act = useRef<RailAct>(null), stage = useContext(StageContext);
  const colour = fillOf(useLiquid(), useTheme()), wanted = useRef(colour);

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
      if (!open || gone) return;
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

  return <div ref={box} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh" />;
}
