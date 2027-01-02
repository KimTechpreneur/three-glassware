import { useEffect, useRef, useState, type CSSProperties } from "react";
import { NoGlass } from "@/components/no-glass.tsx";
import { useRail } from "@/components/rail.tsx";
import { Still } from "@/components/still.tsx";
import { Button } from "@/components/ui/button.tsx";
import { facts, itemOf } from "@/content/items.ts";
import { LINE_UP } from "@/content/line-up.ts";
import { SIZES, type ItemName } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { cn } from "@/lib/utils.ts";

const Name = ({ name, className }: { name: ItemName; className?: string }) => {
  const { slug, title } = itemOf(name), { low, high } = facts(name, SIZES[name][0]);
  return (
    <a href={to(`items/${slug}/`)} className={cn("group/name block rounded-s text-small leading-tight", className)}>
      {/* The other name of an item would not fit here. */}
      <span className="block font-medium group-hover/name:underline group-hover/name:underline-offset-4">{title.replace(/ ?\(.+\)/, "")}</span>
      <span className="block pt-0.5 text-soft">{((high - low) * 100).toFixed(1)}&nbsp;cm</span>
    </a>
  );
};

/** Where the row stands before a script has measured the page. `survey` in `rail.tsx` sets these again. */
const PLACE = { "--bench": "70svh", "--tube": "2.5rem", "--pitch": "7.5rem", "--metre": "50rem" } as CSSProperties;

/** The camera moves back, and the tube turns out to be one item on a bench. The glass belongs to the burette of the page. Until it is made, pictures stand in its place. */
export function Items() {
  const rail = useRail(), row = useRef<HTMLDivElement>(null), names = useRef<HTMLLIElement>(null), [made, setMade] = useState(false), [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!rail) return;
    const box = row.current!, look = () => setMade(rail.crowded), slide = () => { rail.slide = box.scrollLeft; };
    rail.addEventListener("frame", look);
    box.addEventListener("scroll", slide, { passive: true });
    return () => {
      rail.removeEventListener("frame", look);
      box.removeEventListener("scroll", slide);
    };
  }, [rail]);
  useEffect(() => {
    // The burette and its flask move on from the row as the bench goes behind the bar, and would pass over their names.
    const watcher = new IntersectionObserver(([{ boundingClientRect, rootBounds }]) => setLeaving(boundingClientRect.top < rootBounds!.top), { rootMargin: "-104px 0px 0px", threshold: 1 });
    watcher.observe(names.current!);
    return () => watcher.disconnect();
  }, []);
  return (
    <section id="items" data-row={16.2} style={PLACE} className="relative h-svh overflow-x-clip">
      <div className="page relative z-1">
        <div data-words className="past pt-20 lg:max-w-[min(27.5rem,50%-2rem)] lg:pt-28 side:pt-18">
          <h2 className="text-title font-semibold">What is on the shelf</h2>
          <p className="mt-4 text-lead text-soft lg:mt-5">The burette you have been reading is 69&nbsp;cm tall. One unit is one metre, so every item fits the others at its real size.</p>
          <Button asChild kind="line" className="mt-5"><a href={to("items/")}>See all 24 items</a></Button>
          <NoGlass className="mt-5" />
        </div>
      </div>
      <div ref={row} className="absolute inset-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none]">
        <ul className="absolute inset-x-0 top-(--bench) isolate text-center">
          <li
            ref={names}
            className={cn("absolute left-(--gutter) grid gap-3 pt-3 text-left whitespace-nowrap transition-opacity focus-within:opacity-100 md:left-(--tube) md:w-(--pitch) md:-translate-x-1/2 md:text-center md:whitespace-normal", leaving && "opacity-0")}
          >
            <Name name="Burette" /><Name name="ConicalFlask" className="[@media(max-height:35rem)]:hidden" />
          </li>
          {LINE_UP.map(({ name, wide, small }) => (
            <li
              key={name} style={{ "--wide": wide, "--small": small } as CSSProperties}
              className={cn("absolute left-[calc(var(--tube)+var(--small)*var(--pitch))] w-(--pitch) -translate-x-1/2 px-1.5 pt-3 in-data-both:left-[calc(var(--tube)+var(--wide)*var(--pitch))]", !small && "hidden in-data-both:block")}
            >
              {/* `stills.mjs` takes the picture right here. */}
              <div data-place={itemOf(name).slug} className="absolute top-[calc(-0.62*var(--metre))] left-1/2 -z-1 h-[calc(0.64*var(--metre))] w-[calc(0.142*var(--metre))] -translate-x-1/2 overflow-clip mask-x-from-85% mask-t-from-95%">
                {!made && <Still name={`row-${itemOf(name).slug}`} />}
              </div>
              <Name name={name} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
