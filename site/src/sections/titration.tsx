import { useEffect, useRef, useState } from "react";
import { TITRATION } from "virtual:measures";
import { Intro } from "@/components/intro.tsx";
import { stop } from "@/components/rail.tsx";
import { Figure } from "@/components/ui/figure.tsx";
import { ScaleSlider, THUMB } from "@/components/ui/scale-slider.tsx";
import { View } from "@/components/view.tsx";
import { GUIDES } from "@/content/guides.ts";
import { addedAt, DROP, MOST, PINK, SAFETY, shareAt } from "@/content/titration.ts";
import type { Titration as TitrationAct } from "@/stage/acts/titration.ts";

const titration = async () => (await import("@/stage/acts/titration.ts")).Titration.make();

function pHAt(added: number) {
  const next = Math.max(1, TITRATION.findIndex(([ml]) => ml >= added - 0.001)), [from, low] = TITRATION[next - 1], [to, high] = TITRATION[next];
  return low + ((high - low) * (added - from)) / (to - from);
}

/** Scrolling opens the tap here, and the scale moves the page, so both always agree. */
export function Titration() {
  const section = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState<TitrationAct>(), [added, setAdded] = useState(0), pH = pHAt(added);
  /** Where the scale has moved the page to. It is finer than the pixels of the page, so there its own value counts. */
  const moved = useRef(NaN);

  /** Where the card starts to stand still on the page, and for how long, in pixels. */
  const run = () => {
    const way = section.current!, held = card.current!;
    return { start: way.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(held).top), length: way.clientHeight - held.clientHeight };
  };

  useEffect(() => {
    const follow = () => {
      if (Math.abs(scrollY - moved.current) < 2) return;
      moved.current = NaN;
      const { start, length } = run();
      setAdded(addedAt(Math.min(1, Math.max(0, (scrollY - start) / length))));
    };
    follow();
    addEventListener("scroll", follow, { passive: true });
    return () => removeEventListener("scroll", follow);
  }, []);
  useEffect(() => { if (act) act.base = added; }, [act, added]);

  return (
    <section id="titration" {...stop(19)} className="waits-[calc(150svh+10rem)] pt-section md:waits-[calc(150svh+6rem)] lg:waits-[calc(50svh+min(100svh-6rem,41rem)+10rem)]">
      <Intro title="The colour turns by itself">
        Put acid in the flask and base in the burette. Nobody wrote “turn pink now”. The pH follows from what is in the flask, and the colour follows from the pH.
      </Intro>
      <div ref={section} className="h-[calc(var(--card)+50svh)] [--card:calc(100svh-5rem)] lg:[--card:min(100svh-6rem,41rem)]">
        <div ref={card} className="card sticky top-16 grid h-(--card) grid-rows-[minmax(0,1fr)_auto] p-2 lg:top-18 lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1 side:grid-cols-[1fr_1.4fr]">
          <div data-crop className="window"><View act={titration} onAct={setAct} still={pH < PINK ? "end-point" : "past-end-point"} label="A burette over a flask. The flask turns pink." className="absolute inset-0" /></div>
          {/* Silent at both ends, so nobody hears of it who jumps past. */}
          <p role="status" className="sr-only">{added > 0 && added < MOST && `The flask is ${pH < PINK ? "clear" : "pink"}.`}</p>
          <div className="flex min-w-0 flex-col justify-center gap-5 px-4 pt-5 pb-3 md:px-8 md:py-8 side:gap-3 side:px-6 side:py-0">
            <div className="flex gap-10">
              <Figure caption="base added">{added.toFixed(2)}&nbsp;mL</Figure>
              <Figure caption="in the flask">pH&nbsp;{pH.toFixed(1)}</Figure>
            </div>
            <Curve added={added} pH={pH} />
            <ScaleSlider
              label="Base added" value={added} max={MOST} step={DROP} line={1} linesPerNumber={5} format={String} spoken={`${added.toFixed(2)} mL added, pH ${pH.toFixed(1)}`}
              note={{ at: added, text: `${added.toFixed(2)}\u00a0mL` }}
              onChange={(ml) => {
                const { start, length } = run();
                moved.current = start + shareAt(ml) * length;
                setAdded(ml);
                scrollTo({ top: moved.current, behavior: "instant" });
              }}
            />
            <div className="text-small text-soft">
              <p>25&nbsp;mL of hydrochloric acid and sodium hydroxide, both 0.1&nbsp;mol/L, with phenolphthalein. Two drops make the difference.</p>
              <p className="mt-2">{SAFETY}</p>
              <p className="mt-3"><a href={GUIDES.titration.href} className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink">Build this titration</a></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Units of the drawing to 1 mL and to one step of pH. */
const X = 10, Y = 9;
const LINE = `M${TITRATION.map(([ml, pH]) => `${ml * X} ${(14 - pH) * Y}`).join("L")}`;

/** The curve that every chemistry book has, drawn as far as the base has gone in. It is as wide as the scale below it, so the ring stands above the knob. */
const Curve = ({ added, pH }: { added: number; pH: number }) => (
  <div style={{ marginInline: THUMB / 2 }} className="side:hidden">
    <svg viewBox={`0 0 ${MOST * X} ${14 * Y}`} role="img" aria-label="The pH stays low, jumps between 24.9 and 25.1 mL and then stays high." className="w-full overflow-visible">
      {[0, 7, 14].map((step) => (
        <g key={step}>
          <path d={`M0 ${(14 - step) * Y}H${MOST * X}`} strokeWidth="1" className="stroke-line" />
          <text x="-7" y={(14 - step) * Y + 4} textAnchor="end" fontSize="11" className="fill-soft">{step}</text>
        </g>
      ))}
      <clipPath id="passed"><rect x="-5" y="-5" width={added * X + 5} height={14 * Y + 10} /></clipPath>
      <path d={LINE} fill="none" strokeWidth="1.25" className="stroke-soft" />
      <path d={LINE} fill="none" strokeWidth="3" strokeLinejoin="round" clipPath="url(#passed)" className="stroke-ink" />
      <circle data-ring cx={added * X} cy={(14 - pH) * Y} r="5" strokeWidth="2.5" className="fill-page stroke-ink" />
    </svg>
  </div>
);
