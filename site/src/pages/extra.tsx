import { useEffect, useState } from "react";
import { CodePanel } from "@/components/code-panel.tsx";
import { Footer } from "@/components/footer.tsx";
import { GuideLinks } from "@/components/guide-links.tsx";
import { LiquidPicker } from "@/components/liquid-picker.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { PieceEnd } from "@/components/piece-end.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Slider } from "@/components/ui/slider.tsx";
import { View } from "@/components/view.tsx";
import { read, tallOf, type Extra } from "@/content/extras.ts";
import { GUIDES } from "@/content/guides.ts";
import { to } from "@/lib/base.ts";
import { fillOf, useLiquid, useTheme } from "@/lib/look.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import type { Showing } from "@/stage/acts/extras.ts";

/** A piece of equipment or an effect to try, with the code that makes it. */
export function ExtraPage({ extra }: { extra: Extra }) {
  const { slug, name, title, line, label, dials, restarts, note, code, pairs } = extra, tall = tallOf(name);
  const [act, setAct] = useState<Showing>(), [values, setValues] = useState(() => Object.fromEntries(dials.map((dial) => [dial.label, dial.start])));
  const colour = fillOf(useLiquid(), useTheme()), tinted = code.React.text.includes("COLOUR");
  useLiquidColour(act);
  useEffect(() => {
    if (act) act.playing = true;
  }, [act]);

  return (
    <>
      <Nav />
      <main id="page" className="page">
        <div className="grid gap-x-16 lg:grid-cols-[1fr_clamp(32.5rem,38vw,34rem)]">
          <View
            act={async () => (await import("@/stage/acts/extras.ts")).Showing.make(name, values, true, 1.2)}
            onAct={setAct} still={`${slug}-tall`} label={label} turns
            className="mt-14 h-105 lg:sticky lg:top-16 lg:mt-16 lg:h-[calc(100svh-4rem)]"
          />
          <div className="grid min-w-0 content-start gap-10 pt-8 pb-24 lg:pt-32">
            <div>
              <p><a href={to("items/")} className="text-soft hover:text-ink">All items</a></p>
              <h1 className="mt-3 text-item font-semibold">{title}</h1>
              <p className="mt-4 text-lead text-soft">{line}{tall && ` It is ${tall} tall.`}</p>
            </div>
            <div className="grid gap-5">
              {dials.map((dial) => (
                <Slider
                  key={dial.label} label={dial.label} value={values[dial.label]} min={dial.least} max={dial.most} step={dial.step} format={(value) => read(dial, value)}
                  onChange={(value) => {
                    setValues({ ...values, [dial.label]: value });
                    act?.turn(dial.label, value);
                  }}
                />
              ))}
              {tinted && <div className="grid grid-cols-[5.5rem_1fr] items-center"><span className="text-soft">Liquid</span><LiquidPicker /></div>}
              {restarts && <Button kind="line" size="s" className="w-fit" onClick={() => act?.restart()}>Start again</Button>}
            </div>
            {note && <p className="text-soft">{note}</p>}
            <NoGlass />
            <CodePanel tabs={code} values={{ ...Object.fromEntries(dials.map(({ label, word }) => [word, String(values[label])])), COLOUR: colour }} />
            <GuideLinks guides={[GUIDES.items, GUIDES.effects, GUIDES.react]} />
          </div>
        </div>
        <PieceEnd slug={slug} pairs={pairs} />
      </main>
      <Footer />
    </>
  );
}
