import { createContext, useContext, useEffect, useRef, useState } from "react";
import { wake } from "@/lib/asleep.tsx";
import { fillOf, useLiquid, useTheme } from "@/lib/look.ts";
import type { Rail as RailAct } from "@/stage/acts/rail.ts";
import { StageContext } from "@/stage/open-stage.ts";
import { BENCH, ZERO, type Row, type Stop } from "@/stage/path.ts";
import { BESIDE } from "@/lib/use-media.ts";
import { FirstStill } from "./first-still.tsx";
import { FlatRail } from "./flat-rail.tsx";

export const RailContext = createContext<Promise<RailAct>>(new Promise(() => {}));

/** The burette of the page, once it is there. */
export function useRail() {
  const coming = useContext(RailContext), [rail, setRail] = useState<RailAct>();
  useEffect(() => void coming.then(setRail), [coming]);
  return rail;
}

/** Attributes for a section: what the burette reads when the section fills the screen, and how far down the surface sits then, from 0 to 1. */
export const stop = (reading: number, at = 0.5) => ({ "data-reading": reading, "data-at": at });

/** Reads the stops from the sections on the page. `tall` is the height of the picture, and `row` is for the section with items at real size, which also gets its measures as style variables. */
function survey(tall: number): { stops: Stop[]; row: Row } {
  const wide = innerWidth, phone = wide < 700, beside = !phone && matchMedia(BESIDE).matches;
  const scale = phone ? 2600 : beside ? 4600 : 3600, x = phone ? 40 : beside ? document.documentElement.clientWidth / 2 : 76;
  const topOf = (element: Element) => element.getBoundingClientRect().top + scrollY;
  const all: Stop[] = [...document.querySelectorAll<HTMLElement>("[data-reading]")].map((section) => ({
    top: topOf(section), reading: Number(section.dataset.reading), hold: "surface", scale, x, below: (Number(section.dataset.at) - 0.5) * tall,
  }));
  // What stands beside the ending has no screen of its own.
  const last = all[all.length - 1], end = document.documentElement.scrollHeight - tall, stops = all.filter((one) => one === last || one.top < end - 0.3 * tall);
  // The first screen leaves room for the beaker above the tube.
  Object.assign(stops[0], phone ? { scale: 2250, below: 365 - tall / 2 } : beside ? { scale: Math.min(5.1 * tall, 4.2 * wide), below: 0.29 * tall } : { below: 0.12 * tall });
  // The end shows the flask on the bench. On small screens the tube makes room for it, while its section is still empty.
  const bench = beside ? tall - 84 : topOf(document.querySelector("[data-bench]")!) - end - 24;
  Object.assign(last, { top: end, hold: "bench", below: bench - tall / 2, scale: phone ? Math.min(1700, 2.1 * tall) : 2.6 * tall }, !beside && { x: wide - (phone ? 88 : 190), slide: [last.top - 0.15 * tall, end - 0.55 * tall] });

  // On low screens the words need the left side. At real size the burette has to fit between the bar and the names under the bench, but on a phone. Where the others stand below the words, the separating funnel is the tallest.
  const view = document.querySelector<HTMLElement>("[data-row]"), low = tall <= 560, row = { pitch: 0.11, both: beside && !low, from: 0, to: 0 };
  if (!view) return { stops, row };
  const room = view.clientHeight, bottom = Math.min(room * 0.84, room - (low ? 76 : 116)), words = view.querySelector("[data-words]")!.getBoundingClientRect().height + 20;
  const metre = Math.min(phone ? 900 : (bottom - 40) / (ZERO + 0.055 - BENCH), beside ? Infinity : (bottom - words) / 0.29);
  const pitch = beside ? Math.min(190, (wide / 2 - 40) / 3.5) : 120, top = topOf(view);
  row.pitch = pitch / metre;
  view.toggleAttribute("data-both", row.both);
  for (const [name, pixels] of Object.entries({ pitch, metre, bench: bottom, tube: x })) view.style.setProperty(`--${name}`, `${pixels}px`);
  // The bench moves with the page from the moment the heading comes in until it is gone behind the bar.
  Object.assign(row, { from: topOf(view.querySelector("h2")!) - tall, to: top + bottom - 64 });
  const next = stops.findIndex((one) => one.top > top), [before, after] = [stops[next - 1], stops[next]];
  before.top = Math.min(before.top, row.from - 0.15 * tall);
  after.top = Math.max(after.top, row.to + 0.3 * tall);
  stops.splice(next, 0, ...[row.from, row.to].map((at, i): Stop => ({ top: at, reading: Number(view.dataset.row) + i, hold: "bench", scale: metre, x, below: top + bottom - at - tall / 2 })));
  return { stops, row };
}

/** The burette that runs behind the whole page. `onAct` must stay the same function. */
export function Rail({ onAct }: { onAct: (act: RailAct) => void }) {
  const box = useRef<HTMLDivElement>(null), pane = useRef<HTMLCanvasElement>(null), act = useRef<RailAct>(null), stage = useContext(StageContext);
  const colour = fillOf(useLiquid(), useTheme()), wanted = useRef(colour), [live, setLive] = useState(false);

  useEffect(() => {
    wanted.current = colour;
    if (act.current) act.current.colour = colour;
  }, [colour]);

  useEffect(() => {
    let hide: (() => void) | undefined, gone = false;
    const watcher = new ResizeObserver(() => {
      const { stops, row } = survey(box.current!.clientHeight);
      act.current?.follow(stops, row);
    });
    const aim = ({ pointerType, clientX, clientY }: PointerEvent) => {
      if (pointerType === "mouse") act.current?.aim((clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1);
    };
    addEventListener("pointermove", aim, { passive: true });
    stage?.then((open) => {
      if (!open) wake();
      if (gone || !open) return;
      open.window = pane.current!;
      hide = open.show(box.current!, async () => {
        const { Rail } = await import("@/stage/acts/rail.ts");
        const { stops, row } = survey(box.current!.clientHeight);
        act.current = await Rail.make(stops, row);
        act.current.colour = wanted.current;
        act.current.addEventListener("frame", () => {
          setLive(true);
          wake();
        });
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

  return (
    <>
      <div ref={box} aria-hidden className="peer pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh" />
      {!live && <FlatRail find={survey} />}
      <FirstStill />
      {/* Here the burette runs up through the bar, which covers all else. */}
      <canvas ref={pane} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-41 mx-auto hidden h-16 w-24 mask-x-from-80% lg:block" />
    </>
  );
}
