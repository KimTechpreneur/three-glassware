import { useEffect, useState } from "react";
import { CodePanel } from "@/components/code-panel.tsx";
import { Footer } from "@/components/footer.tsx";
import { LiquidPicker } from "@/components/liquid-picker.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { Shelf, ShelfItem } from "@/components/shelf-item.tsx";
import { Button } from "@/components/ui/button.tsx";
import { CopyLabel } from "@/components/ui/copy-label.tsx";
import { Figure } from "@/components/ui/figure.tsx";
import { ScaleSlider } from "@/components/ui/scale-slider.tsx";
import { Slider } from "@/components/ui/slider.tsx";
import { View } from "@/components/view.tsx";
import { ITEMS, specimen, type Item } from "@/content/items.ts";
import { LIQUIDS, type Liquid } from "@/content/liquids.ts";
import { to } from "@/lib/base.ts";
import { fillOf, setLook, useLiquid, useTheme } from "@/lib/look.ts";
import { useAddress } from "@/lib/use-address.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";

const DEGREES = 180 / Math.PI;

/** One item to try, with the code that makes it. */
export function ItemPage({ item }: { item: Item }) {
  const { slug, title, short, line, marked, brim, height, control, code, pairs, scale: [mark, marksPerNumber, step] } = item, tips = control === "Tilt";
  const [act, setAct] = useState<Specimen>(), [volume, setVolume] = useState(marked * 0.6), [turn, setTurn] = useState(0);
  const liquid = useLiquid(), colour = fillOf(liquid, useTheme()), { copied, copy } = useCopy(() => location.href);
  useLiquidColour(act);
  useAddress({ volume: String(volume), [control.toLowerCase()]: String(turn), liquid }, (values) => {
    const read = (name: string, most: number) => Math.min(most, Math.max(0, Number(values.get(name))));
    if (values.has("volume")) setVolume(read("volume", marked));
    setTurn(read(control.toLowerCase(), tips ? 90 : 100));
    if (values.get("liquid")! in LIQUIDS) setLook({ liquid: values.get("liquid") as Liquid });
  });
  useEffect(() => act?.fill(volume / marked), [act, volume, marked]);
  useEffect(() => {
    if (!act) return;
    if (tips) act.tip(Math.min(act.steepest, turn / DEGREES));
    else act.open = turn / 100;
  }, [act, turn, volume, tips]);

  return (
    <>
      <Nav />
      <main id="page" className="page">
        <div className="grid gap-x-16 lg:grid-cols-[1fr_32.5rem]">
          <View
            act={() => specimen(item, { height: height * (tips ? 1.7 : 1.12), y: height * (tips ? 0.55 : 0.5), lamp: true })} onAct={setAct} still={`${slug}-tall`} label={`${title}.`} turns
            className="mt-14 h-105 lg:sticky lg:top-16 lg:mt-16 lg:h-[calc(100svh-4rem)]"
          />
          <div className="grid min-w-0 content-start gap-10 pb-24 pt-8 lg:pt-36">
            <div>
              <h1 className="text-item font-semibold">{title}</h1>
              <p className="mt-4 text-lead text-soft">{line}</p>
            </div>
            <div className="grid gap-5">
              <ScaleSlider
                label="Volume" value={volume} max={marked} step={step} line={mark} linesPerNumber={marksPerNumber} format={(value) => `${value}`}
                note={{ at: volume, text: `${volume} mL` }} onChange={setVolume}
              />
              <Slider label={control} value={turn} max={tips ? 90 : 100} step={1} format={(value) => (tips ? `${value}°` : `${value}%`)} onChange={setTurn} />
              <div className="grid grid-cols-[5.5rem_1fr] items-center"><span className="text-soft">Liquid</span><LiquidPicker /></div>
            </div>
            <NoGlass />
            <CodePanel
              tabs={code}
              values={{ VOLUME: String(volume), READING: String(marked - volume), TILT: (turn / DEGREES).toFixed(2), OPEN: String(turn / 100), COLOUR: colour }}
            />
            <Button kind="line" size="s" className="w-fit" onClick={copy}>
              {copied ? <CopyLabel copied /> : `Copy a link to this ${short}`}
            </Button>
            <div className="grid grid-cols-3 gap-4 border-t border-line pt-8">
              <Figure caption="marked to">{marked}&nbsp;mL</Figure>
              <Figure caption="to the brim">{brim}&nbsp;mL</Figure>
              <Figure caption="tall">{(height * 100).toFixed(height < 0.2 ? 1 : 0)}&nbsp;cm</Figure>
            </div>
          </div>
        </div>
        <section className="border-t border-line py-section">
          <h2 className="mb-10 text-title font-semibold">Goes well with</h2>
          <Shelf>{ITEMS.filter(({ slug }) => pairs.includes(slug)).map((other) => <ShelfItem key={other.slug} item={other} />)}</Shelf>
          <p className="mt-12"><a href={to("#items")} className="font-semibold underline-offset-4 hover:underline">See all items</a></p>
        </section>
      </main>
      <Footer />
    </>
  );
}
