import { stop } from "@/components/rail.tsx";
import { Shelf, ShelfExtra, ShelfItem } from "@/components/shelf-item.tsx";
import { EXTRAS } from "@/content/extras.ts";
import { GUIDES } from "@/content/guides.ts";
import { ITEMS } from "@/content/items.ts";

/** All glass, one place each, and a place for what a visitor makes. Below it, what goes with the glass. */
export const ShelfSection = () => (
  <section id="items" {...stop(21)} className="pt-24 lg:pt-32">
    <Shelf>
      {ITEMS.map((item) => <ShelfItem key={item.slug} item={item} />)}
      <li className="flex flex-col justify-end md:col-span-2 side:col-span-1">
        <Outline />
        <div className="flex-1 border-t border-ink pt-4 pr-6">
          <h3 className="text-heading font-semibold"><a href={GUIDES.own.href} className="hover:underline hover:underline-offset-4">Your own</a></h3>
          <p className="mt-1 max-w-[27.5rem] text-soft">Give the outline as a list of points, and it pours like the others.</p>
          <p className="flex min-h-11 flex-wrap items-center gap-x-6 pt-1">
            <code className="text-code">new OpenVessel(inside, wall)</code>
            <a href={GUIDES.own.href} className="text-small font-medium underline decoration-line underline-offset-4 hover:decoration-ink">Draw your own</a>
          </p>
        </div>
      </li>
    </Shelf>
    <p className="past mt-12 text-soft">Most come in several sizes. A beaker goes from 50 to 1000&nbsp;mL.</p>
    <h2 className="past mt-section mb-8 max-w-[27.5rem] text-title font-semibold">What holds it, heats it and happens in it</h2>
    <Shelf>
      {EXTRAS.map((extra) => <ShelfExtra key={extra.slug} extra={extra} />)}
      <li className="flex flex-col justify-end md:col-span-2 side:col-span-1">
        <div className="border-t border-line pt-4 pr-6 lg:min-h-40">
          <p className="max-w-[27.5rem] text-soft">Every effect is an object that you add to a scene and move on in each frame. Show one heavy effect at a time on small computers.</p>
          <p className="pt-2"><a href={GUIDES.effects.href} className="text-small font-medium underline decoration-line underline-offset-4 hover:decoration-ink">{GUIDES.effects.title}</a></p>
        </div>
      </li>
    </Shelf>
  </section>
);

/** Half an outline, as the guide draws it: radius and height of each corner. */
const POINTS = [[0, 4], [38, 4], [46, 12], [44, 40], [18, 74], [18, 96], [26, 108]];
const HALF = POINTS.map(([x, y]) => `${x} ${112 - y}`).join("L");

const Outline = () => (
  <svg viewBox="-110 0 220 112" aria-hidden className="h-56 w-full md:h-64">
    <path d="M0 0V112" strokeWidth="0.6" strokeDasharray="2.5 2.5" className="stroke-soft" />
    <path d={`M${HALF}`} fill="none" strokeWidth="1.2" strokeLinejoin="round" className="stroke-ink" />
    <path d={`M${HALF}`} fill="none" strokeWidth="0.6" strokeDasharray="1.5 2.5" transform="scale(-1 1)" className="stroke-soft" />
    {POINTS.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={112 - y} r="2" strokeWidth="1.2" className="fill-page stroke-ink" />)}
  </svg>
);
