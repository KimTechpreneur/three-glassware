import { useEffect, useRef } from "react";
import { facts, itemOf } from "@/content/items.ts";
import { LEFT, RIGHT } from "@/content/line-up.ts";
import { SIZES, type ItemName } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import type { Rail } from "@/stage/acts/rail.ts";

/** The names, by how many places to the right of the burette each item stands. */
const PLACES: [number, ItemName][] = [...LEFT.map((name, i): [number, ItemName] => [-i - 1, name]).reverse(), [0, "Burette"], ...RIGHT.map((name, i): [number, ItemName] => [i + 1, name])];

const Name = ({ name }: { name: ItemName }) => {
  const { slug, title } = itemOf(name), { low, high } = facts(name, SIZES[name][0]);
  return (
    <a href={to(`items/${slug}/`)} className="group/name block rounded-s text-small leading-tight">
      {/* The other name of an item would not fit here. */}
      <span className="block font-medium group-hover/name:underline group-hover/name:underline-offset-4">{title.replace(/ ?\(.+\)/, "")}</span>
      <span className="block pt-0.5 text-soft">{((high - low) * 100).toFixed(1)}&nbsp;cm</span>
    </a>
  );
};

/** The camera moves back, and the tube turns out to be one item on a bench. The glass belongs to the burette of the page. */
export function RealSize({ rail }: { rail: Rail | undefined }) {
  const names = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!rail) return;
    // The names go where the glass goes, and leave before it sinks.
    const follow = () => {
      const { style, parentElement } = names.current!, { bench, pitch, here } = rail.row;
      style.opacity = here ? String(Math.max(0, 1 - 8 * (1 - here))) : "";
      if (!here) return;
      style.setProperty("--step", `${pitch}px`);
      style.translate = `0 ${bench - parentElement!.getBoundingClientRect().top - names.current!.offsetTop}px`;
    };
    rail.addEventListener("frame", follow);
    return () => rail.removeEventListener("frame", follow);
  }, [rail]);
  return (
    <section data-row className="h-[200svh] lg:mt-[40svh]">
      <div className="sticky top-0 h-svh overflow-x-clip">
        <div data-words className="past pt-20 lg:max-w-[27.5rem] lg:pt-28 side:max-w-[42%] side:pt-18">
          <h2 className="text-title font-semibold">What is on the shelf</h2>
          <p className="mt-4 text-lead text-soft lg:mt-5">The burette you have been reading is 69&nbsp;cm tall. One unit is one metre, so every item fits the others at its real size.</p>
        </div>
        <ul ref={names} className="absolute inset-x-0 top-(--bench) hidden pt-3 text-center opacity-0 [--step:var(--pitch)] focus-within:opacity-100! lg:not-in-data-flat:block side:hidden!">
          {PLACES.map(([place, name]) => (
            <li key={name} style={{ left: `calc(50% + ${place} * var(--step))` }} className="absolute w-(--pitch) -translate-x-1/2"><Name name={name} /></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
