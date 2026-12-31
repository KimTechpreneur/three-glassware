import { useEffect, useState } from "react";
import { CodePanel } from "@/components/code-panel.tsx";
import { Footer } from "@/components/footer.tsx";
import { GuideLinks } from "@/components/guide-links.tsx";
import { LiquidPicker } from "@/components/liquid-picker.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { PieceEnd } from "@/components/piece-end.tsx";
import { Button } from "@/components/ui/button.tsx";
import { CopyLabel } from "@/components/ui/copy-label.tsx";
import { Figure } from "@/components/ui/figure.tsx";
import { ScaleSlider } from "@/components/ui/scale-slider.tsx";
import { Segmented } from "@/components/ui/segmented.tsx";
import { Slider } from "@/components/ui/slider.tsx";
import { View } from "@/components/view.tsx";
import { GUIDES } from "@/content/guides.ts";
import { facts, make, whole, type Item } from "@/content/items.ts";
import { LIQUIDS, type Liquid } from "@/content/liquids.ts";
import { SIZES } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { fillOf, setLook, useLiquid, useTheme } from "@/lib/look.ts";
import { ticks } from "@/lib/ticks.ts";
import { useAddress } from "@/lib/use-address.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { useLive } from "@/lib/use-live.ts";
import { cn } from "@/lib/utils.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";

const DEGREES = 180 / Math.PI;
/** Height of the picture on an item page, in heights of the item. A tipped one needs more room. */
const ROOM = { tips: 1.6, opens: 1.14 };
/** How far up the picture an item stands, in shares of its height. */
const STAND = { tips: 0.15, opens: 0.06 };

/** One item to try, with the code that makes it. */
export function ItemPage({ item }: { item: Item }) {
  const { slug, name, title, short, line, control, cover, close, code, open = code, start, pairs } = item, tips = control === "Tilt", sizes = SIZES[name] as readonly number[];
  const [act, setAct] = useState<Specimen>(), [size, setSize] = useState(sizes[0]), { full, brim, low, high, across } = facts(name, size), scale = ticks(full);
  const snap = (volume: number) => Number((Math.round(volume / scale.step) * scale.step).toFixed(2));
  const [asked, setAsked] = useState(start ?? snap(full * 0.6)), [turn, setTurn] = useState(0), [closed, setClosed] = useState(!!cover && tips), [near, setNear] = useState(false);
  const running = !tips && turn > 0, left = useLive(act, (now) => snap(now.volume), asked), volume = running ? left : asked, reading = Number((full - volume).toFixed(2));
  const liquid = useLiquid(), colour = fillOf(liquid, useTheme()), { copied, copy } = useCopy(() => location.href);
  const unit = across ? "mm" : "mL", kind = tips ? "tips" : "opens", view = close && near ? { height: close } : whole(name, size, ROOM[kind], STAND[kind]);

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
  useEffect(() => act?.show(view), [act, near]);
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
        <div className="grid gap-x-16 lg:grid-cols-[1fr_clamp(32.5rem,38vw,34rem)]">
          <View
            act={async () => new (await import("@/stage/acts/specimen.ts")).Specimen(await make(name, size), full, view, { lamp: true })}
            onAct={setAct} still={`${slug}-tall`} label={`${title}.`} turns
            className={cn(
              "mt-14 h-105 lg:sticky lg:top-16 lg:mt-16 lg:h-[calc(100svh-4rem)]",
              // On a small screen the page goes on below the cut end of a close up.
              close && near && "after:absolute after:inset-x-0 after:bottom-0 after:h-24 after:bg-linear-to-t after:from-page lg:after:hidden",
            )}
          />
          <div className="grid min-w-0 content-start gap-10 pt-8 pb-24 lg:pt-32">
            <div>
              <p><a href={to("items/")} className="text-soft hover:text-ink">All items</a></p>
              <h1 className="mt-3 text-item font-semibold">{title}</h1>
              <p className="mt-4 text-lead text-soft">{line}</p>
            </div>
            <div className="grid gap-5">
              {name === "Burette" ? (
                <div>
                  <ScaleSlider label="Reading" value={reading} max={full} {...scale} format={String} note={{ at: reading, text: `reads ${reading}\u00a0mL` }} onChange={(next) => setAsked(full - next)} />
                  <p className="text-soft">The scale counts what was let out. Left in the tube: {volume}&nbsp;mL.</p>
                </div>
              ) : <ScaleSlider label="Volume" value={volume} max={full} {...scale} format={String} note={{ at: volume, text: `${volume}\u00a0mL` }} onChange={setAsked} />}
              <Slider
                label={control} value={turn} max={tips ? 90 : 100} step={1} format={(value) => (tips ? `${value}°` : `${value}%`)}
                onChange={(next) => {
                  if (running) setAsked(left);
                  setTurn(next);
                }}
              />
              {close && (
                <div className="grid grid-cols-[5.5rem_1fr] items-center">
                  <span className="text-soft">View</span>
                  <Segmented label="View" choices={{ whole: "Whole", near: "Close up" }} value={near ? "near" : "whole"} onChange={(next) => setNear(next === "near")} />
                </div>
              )}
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
              tabs={running && !closed ? open : code}
              values={{
                SIZE: size === sizes[0] ? "" : String(size), ARGS: size === sizes[0] ? undefined : String(size),
                VOLUME: String(volume), READING: String(reading), COLOUR: colour, LIFT: (facts("ConicalFlask", 250).high + 0.015 - low).toFixed(2),
                CLOSED: cover && String(closed), TILT: (turn / DEGREES).toFixed(2), OPEN: String(turn / 100),
              }}
            />
            <Button kind="line" size="s" className="w-fit" onClick={copy}>
              {copied ? <CopyLabel copied /> : `Copy a link to this ${short}`}
            </Button>
            <GuideLinks guides={[GUIDES.items, GUIDES.pouring, GUIDES.react]} />
            <div className="grid grid-cols-3 gap-4 border-t border-line pt-8">
              <Figure caption="sold as">{size}&nbsp;{unit}</Figure>
              <Figure caption="to the brim">{brim < 10 ? brim : Math.round(brim)}&nbsp;mL</Figure>
              <Figure caption="tall">{((high - low) * 100).toFixed(1)}&nbsp;cm</Figure>
            </div>
          </div>
        </div>
        <PieceEnd slug={slug} pairs={pairs} />
      </main>
      <Footer />
    </>
  );
}
