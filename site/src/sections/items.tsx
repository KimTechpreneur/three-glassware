import { useEffect, useRef, type CSSProperties } from "react";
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

/** The camera moves back, and the tube turns out to be one item on a bench. The glass belongs to the burette of the page. */
export function Items() {
  const rail = useRail(), row = useRef<HTMLDivElement>(null), names = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!rail) return;
    // The names go where the glass goes, and leave before it sinks. They are written after all others have read, so the page is laid out once.
    const follow = () => {
      const { style } = names.current!, { bench, pitch, here } = rail.row, seen = 1 - 40 * (1 - here), top = seen > 0 ? row.current!.getBoundingClientRect().top : 0;
      queueMicrotask(() => {
        if (seen > 0) {
          style.translate = `0 ${bench - top}px`;
          style.setProperty("--step", `${pitch}px`);
        }
        style.opacity = seen > 0 ? String(seen) : "";
      });
    };
    const slide = () => { rail.slide = row.current!.scrollLeft; };
    const box = row.current!;
    rail.addEventListener("frame", follow);
    box.addEventListener("scroll", slide, { passive: true });
    return () => {
      rail.removeEventListener("frame", follow);
      box.removeEventListener("scroll", slide);
    };
  }, [rail]);
  return (
    <section id="items" data-row={14} className="h-[110svh] in-data-flat:h-auto">
      <div className="sticky top-0 h-svh overflow-x-clip in-data-flat:static in-data-flat:h-auto">
        <div className="page">
          <div data-words className="past pt-20 lg:max-w-[min(27.5rem,50%-2rem)] lg:pt-28 side:pt-18">
            <h2 className="text-title font-semibold">What is on the shelf</h2>
            <p className="mt-4 text-lead text-soft lg:mt-5">The burette you have been reading is 69&nbsp;cm tall. One unit is one metre, so every item fits the others at its real size.</p>
            <Button asChild kind="line" className="mt-5"><a href={to("items/")}>See all 24 items</a></Button>
            <NoGlass className="mt-5" />
          </div>
        </div>
        <div ref={row} className="absolute inset-x-0 top-[calc(var(--bench)-18rem)] bottom-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] in-data-flat:hidden">
          <ul ref={names} className="absolute inset-x-0 top-0 h-40 translate-y-72 text-center opacity-0 [--step:var(--pitch)] contain-layout focus-within:opacity-100!">
            <li className="absolute left-(--gutter) grid gap-3 pt-3 text-left whitespace-nowrap md:left-(--tube) md:w-(--pitch) md:-translate-x-1/2 md:text-center md:whitespace-normal"><Name name="Burette" /><Name name="ConicalFlask" className="[@media(max-height:35rem)]:hidden" /></li>
            {LINE_UP.map(({ name, wide, small }) => (
              <li
                key={name} style={{ "--wide": wide, "--small": small } as CSSProperties}
                className={cn("absolute left-[calc(var(--tube)+var(--small)*var(--step))] w-(--pitch) -translate-x-1/2 px-1.5 pt-3 in-data-both:left-[calc(var(--tube)+var(--wide)*var(--step))]", !small && "hidden in-data-both:block")}
              >
                <Name name={name} />
              </li>
            ))}
          </ul>
        </div>
        <div className="page hidden pt-10 in-data-flat:block">
          <ul className="past grid grid-cols-2 gap-8 text-center md:grid-cols-3 lg:grid-cols-6">
            {LINE_UP.map(({ name }) => <li key={name}><div className="relative h-56 overflow-clip"><Still name={itemOf(name).slug} /></div><Name name={name} className="pt-3" /></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
