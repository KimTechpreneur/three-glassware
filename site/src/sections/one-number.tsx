import { useEffect, useState } from "react";
import { Intro } from "@/components/intro.tsx";
import { LiveNumber } from "@/components/live-number.tsx";
import { stop } from "@/components/rail.tsx";
import { ScaleSlider } from "@/components/ui/scale-slider.tsx";
import { View } from "@/components/view.tsx";
import { itemOf } from "@/content/items.ts";
import { SHAPES } from "@/content/shapes.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { WIDE } from "@/lib/use-media.ts";
import { cn } from "@/lib/utils.ts";
import type { Shapes } from "@/stage/acts/shapes.ts";

const shapes = async () => (await import("@/stage/acts/shapes.ts")).Shapes.make(matchMedia(WIDE).matches ? SHAPES.length : 3);

/** One volume for glasses of every shape. */
function SameVolume() {
  const [act, setAct] = useState<Shapes>(), [volume, setVolume] = useState(60);
  useLiquidColour(act);
  useEffect(() => { if (act) act.volume = volume; }, [act, volume]);
  return (
    <article className="card p-2">
      <div data-crop className="window h-72 md:h-[22rem]">
        <View act={shapes} onAct={setAct} still="shapes" label={`Glasses of different shapes with ${volume} mL in each.`} className="absolute inset-0" />
      </div>
      <ul className="grid grid-cols-3 pt-4 text-center md:grid-cols-5">
        {SHAPES.map((name, i) => (
          <li key={name} className={cn(i > 2 && "max-md:hidden")}>
            <span className="text-number font-semibold in-data-flat:hidden"><LiveNumber act={act} read={(now) => now.height(i)} digits={0} start={0} />&nbsp;mm</span>
            <span className="block px-1 text-small text-soft">{itemOf(name).title}</span>
          </li>
        ))}
      </ul>
      <div className="mx-auto max-w-[44rem] px-4 pt-6 pb-2 in-data-flat:hidden md:px-5">
        <ScaleSlider label="Volume in each glass" value={volume} max={100} step={1} line={5} linesPerNumber={4} format={String} spoken={`${volume} mL`} note={{ at: volume, text: `${volume}\u00a0mL` }} onChange={setVolume} />
        <p className="text-center text-small text-soft">The same volume in each glass, and how high it stands above the bench.</p>
      </div>
    </article>
  );
}

export const OneNumber = () => (
  <section {...stop(28, 0.3)} className="waits-[55rem] pt-section lg:waits-[50rem]">
    <Intro title={<><span className="block">You set the volume.</span> The shape does the rest.</>}>
      The kit adds up the space under a line inside the glass, and moves the line until the volume is right. It does this again at every tilt. Against a sum of 40,000 thin slices it was never more than 0.01&nbsp;mL away.
    </Intro>
    <SameVolume />
  </section>
);
