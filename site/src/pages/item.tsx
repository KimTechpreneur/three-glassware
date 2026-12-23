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
import { Segmented } from "@/components/ui/segmented.tsx";
import { Slider } from "@/components/ui/slider.tsx";
import { View } from "@/components/view.tsx";
import { GUIDES } from "@/content/guides.ts";
import { facts, itemOf, ITEMS, make, whole, type Item } from "@/content/items.ts";
import { LIQUIDS, type Liquid } from "@/content/liquids.ts";
import { SIZES } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { fillOf, setLook, useLiquid, useTheme } from "@/lib/look.ts";
import { ticks } from "@/lib/ticks.ts";
import { useAddress } from "@/lib/use-address.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { useLive } from "@/lib/use-live.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";

const DEGREES = 180 / Math.PI;
/** Height of the picture on an item page, in heights of the item. A tipped one needs more room. */
const ROOM = { tips: 1.6, opens: 1.14 };
/** How far up the picture an item stands, in shares of its height. */
const STAND = { tips: 0.15, opens: 0.06 };

/** One item to try, with the code that makes it. */
export function ItemPage({ item }: { item: Item }) {
  const { slug, name, title, short, line, control, cover, code, pairs } = item, tips = control === "Tilt", sizes = SIZES[name] as readonly number[];
  const [act, setAct] = useState<Specimen>(), [size, setSize] = useState(sizes[0]), { full, brim, low, high, across } = facts(name, size), scale = ticks(full);
  const snap = (volume: number) => Number((Math.round(volume / scale.step) * scale.step).toFixed(2));
  const [asked, setAsked] = useState(snap(full * 0.6)), [turn, setTurn] = useState(0), [closed, setClosed] = useState(!!cover && tips);
  const running = !tips && turn > 0, left = useLive(act, (now) => snap(now.volume), asked), volume = running ? left : asked;
  const liquid = useLiquid(), colour = fillOf(liquid, useTheme()), { copied, copy } = useCopy(() => location.href);
  const at = ITEMS.indexOf(item), unit = across ? "mm" : "mL", kind = tips ? "tips" : "opens", view = whole(name, size, ROOM[kind], STAND[kind]);

  const resize = (next: number) => {
    const { full: room } = facts(name, next), { step } = ticks(room);
    setAsked(Number((Math.round(((volume / full) * room) / step) * step).toFixed(2)));
    setSize(next);
  };

  useLiquidColour(act);
  useAddress({ size: String(size), volume: String(volume), [control.toLowerCase()]: String(turn), liquid }, (values) => {
    const read = (key: string, most: number) => Math.min(most, Math.max(0, Number(values.get(key))));
    const wanted = sizes.find((one) => one === Number(values.get("size"))) ?? size;
    setSize(wanted);
    if (values.has("volume")) setAsked(read("volume", facts(name, wanted).full));
    setTurn(read(control.toLowerCase(), tips ? 90 : 100));
    if (values.get("liquid")! in LIQUIDS) setLook({ liquid: values.get("liquid") as Liquid });
  });

  // The item changes before the volume and the tilt, which belong to the new one.
  useEffect(() => {
    if (!act || act.vessel.size === size) return;
    let gone = false;
    make(name, size).then((vessel) => {
      if (gone) return;
      act.put(vessel, full, view);
      act.colour = colour;
      act.fill(asked / full);
    });
    return () => { gone = true; };
  }, [act, size]);
  useEffect(() => act?.fill(asked / full), [act, asked]);
  useEffect(() => {
    if (!act) return;
    act.closed = closed;
    if (tips) act.tip(Math.min(act.steepest, turn / DEGREES));
    else act.open = turn / 100;
  }, [act, turn, asked, closed, tips]);

  return (
    <>
      <Nav />
      <main id="page" className="page">
        <div className="grid gap-x-16 lg:grid-cols-[1fr_32.5rem]">
          <View
            act={async () => new (await import("@/stage/acts/specimen.ts")).Specimen(await make(name, size), full, view, true)}
            onAct={setAct} still={`${slug}-tall`} label={`${title}.`} turns
            className="mt-14 h-105 lg:sticky lg:top-16 lg:mt-16 lg:h-[calc(100svh-4rem)]"
          />
          <div className="grid min-w-0 content-start gap-10 pt-8 pb-24 lg:pt-32">
            <div>
              <p><a href={to("items/")} className="text-soft hover:text-ink">All items</a></p>
              <h1 className="mt-3 text-item font-semibold">{title}</h1>
              <p className="mt-4 text-lead text-soft">{line}</p>
            </div>
            <div className="grid gap-5">
              <ScaleSlider label="Volume" value={volume} max={full} {...scale} format={String} note={{ at: volume, text: `${volume}\u00a0mL` }} onChange={setAsked} />
              <Slider
                label={control} value={turn} max={tips ? 90 : 100} step={1} format={(value) => (tips ? `${value}°` : `${value}%`)}
                onChange={(next) => {
                  if (running) setAsked(left);
                  setTurn(next);
                }}
              />
              {cover && (
                <div className="grid grid-cols-[5.5rem_1fr] items-center">
                  <span className="text-soft">{cover}</span>
                  <Segmented label={cover} choices={{ on: cover === "Lid" ? "On" : "In", off: cover === "Lid" ? "Off" : "Out" }} value={closed ? "on" : "off"} onChange={(next) => setClosed(next === "on")} />
                </div>
              )}
              {sizes.length > 1 && (
                <div className="grid items-center gap-y-2 md:grid-cols-[5.5rem_1fr]">
                  <span className="text-soft">Size, {unit}</span>
                  <Segmented label="Size" choices={Object.fromEntries([...sizes].sort((a, b) => a - b).map((one) => [one, String(one)]))} value={String(size)} onChange={(next) => resize(Number(next))} />
                </div>
              )}
              <div className="grid grid-cols-[5.5rem_1fr] items-center"><span className="text-soft">Liquid</span><LiquidPicker /></div>
            </div>
            {closed && turn > 0 && <p className="text-soft">The {cover?.toLowerCase()} is {cover === "Lid" ? "on" : "in"}, so nothing leaves.</p>}
            <NoGlass />
            <CodePanel
              tabs={code}
              values={{
                SIZE: size === sizes[0] ? "" : String(size), ARGS: size === sizes[0] ? undefined : String(size),
                VOLUME: String(volume), READING: String(Number((full - volume).toFixed(2))), COLOUR: colour,
                CLOSED: cover && String(closed), TILT: (turn / DEGREES).toFixed(2), OPEN: String(turn / 100),
              }}
            />
            <Button kind="line" size="s" className="w-fit" onClick={copy}>
              {copied ? <CopyLabel copied /> : `Copy a link to this ${short}`}
            </Button>
            <p className="flex flex-wrap gap-x-8 gap-y-2 text-small">
              {[GUIDES.items, GUIDES.pouring, GUIDES.react].map(({ title, href }) => <a key={title} href={href} className="py-1 font-medium underline decoration-line underline-offset-4 hover:decoration-ink">{title}</a>)}
            </p>
            <div className="grid grid-cols-3 gap-4 border-t border-line pt-8">
              <Figure caption="sold as">{size}&nbsp;{unit}</Figure>
              <Figure caption="to the brim">{brim < 10 ? brim : Math.round(brim)}&nbsp;mL</Figure>
              <Figure caption="tall">{((high - low) * 100).toFixed(1)}&nbsp;cm</Figure>
            </div>
          </div>
        </div>
        <section className="border-t border-line py-section">
          <h2 className="mb-10 text-title font-semibold">Goes well with</h2>
          <Shelf gap={false}>{pairs.map((pair) => <ShelfItem key={pair} item={itemOf(pair)} />)}</Shelf>
        </section>
        <nav aria-label="Items beside this one" className="flex justify-between border-t border-line py-6 font-medium">
          {[ITEMS[at - 1], ITEMS[at + 1]].map((other, i) => (other ? <a key={other.slug} href={to(`items/${other.slug}/`)} className="py-2 text-soft hover:text-ink">{["Previous", "Next"][i]}: {other.title}</a> : <span key={i} />))}
        </nav>
      </main>
      <Footer />
    </>
  );
}
