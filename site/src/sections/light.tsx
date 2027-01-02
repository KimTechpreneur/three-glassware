import { useContext, useEffect, useRef, useState } from "react";
import { LiquidPicker } from "@/components/liquid-picker.tsx";
import { NavPicture } from "@/components/nav.tsx";
import { stop, useRail } from "@/components/rail.tsx";
import { Split } from "@/components/split.tsx";
import { Segmented } from "@/components/ui/segmented.tsx";
import { View } from "@/components/view.tsx";
import { ROOMS } from "@/content/rooms.ts";
import { setLook, sweep, useRoom, useTheme, type Theme } from "@/lib/look.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { BESIDE } from "@/lib/use-media.ts";
import type { Pairs } from "@/stage/acts/pairs.ts";
import { StageContext } from "@/stage/open-stage.ts";

const pairs = async () => (await import("@/stage/acts/pairs.ts")).Pairs.make(matchMedia(BESIDE).matches);

/** The burette of the page, drawn again in the light of this half. */
function Tube() {
  const box = useRef<HTMLDivElement>(null), stage = useContext(StageContext), rail = useRail();
  useEffect(() => {
    if (!rail || !stage) return;
    let hide: (() => void) | undefined;
    void stage.then((open) => { hide = open?.show(box.current!, async () => rail); });
    return () => hide?.();
  }, [stage, rail]);
  return <div ref={box} className="peer/tube pointer-events-none fixed inset-x-0 top-0 h-lvh" />;
}

function Half({ theme }: { theme: Theme }) {
  const [act, setAct] = useState<Pairs>();
  useLiquidColour(act, theme);
  return (
    <>
      <Tube />
      {/* Both halves say the same, so one is enough to hear. */}
      <div aria-hidden={theme === "dark"} className="page relative z-1 pt-24 lg:pt-32 side:pt-20">
        <div className="beside">
          <h2 className="text-title font-semibold">Change the light. The glass answers.</h2>
          <p className="mt-5 max-w-[27.5rem] text-lead text-soft">
            Drag the line. On one side the light comes from behind the glass. On the other the background is dark, and the edges shine.
          </p>
        </div>
      </div>
      {/* Its still picture leaves room for the tube, which is drawn first. */}
      <View
        act={pairs} onAct={setAct} still="pairs" label="A flask, a beaker and a round flask on each side of the burette."
        className="absolute inset-x-0 bottom-0 h-1/2 [--tube:2.5rem] peer-data-live/tube:not-data-live:mask-[linear-gradient(90deg,#000_calc(var(--tube)-6rem),#0000_calc(var(--tube)-2.25rem)_calc(var(--tube)+2.25rem),#000_calc(var(--tube)+6rem))] md:[--tube:4.75rem] lg:h-[56%] lg:[--tube:50%] side:h-[42%]"
      />
    </>
  );
}

/** The same glass in two kinds of light. The bar at the top follows the line too. */
export function Light() {
  const [share, setShare] = useState(0.5), theme = useTheme(), room = useRoom();
  const pane = useRef<HTMLDivElement>(null), bars = { light: useRef<HTMLDivElement>(null), dark: useRef<HTMLDivElement>(null) };

  useEffect(() => {
    // Not on the root, where every change makes the browser work out the styles of the whole page again.
    const { style: real } = document.querySelector<HTMLElement>("header.nav")!;
    const follow = () => {
      const { top, bottom, width } = pane.current!.getBoundingClientRect(), line = share * width;
      // Away from the bar nothing changes from one scroll to the next.
      const tall = bars.light.current!.clientHeight, from = Math.min(tall, Math.max(0, top)), to = Math.min(tall, Math.max(0, tall - bottom));
      // The ground of the real bar stops where the pane passes under it, as the pictures of the bar bring their own.
      real.setProperty("--bar", `inset(${to ? tall - to : 0}px 0 ${to ? 0 : tall - from}px)`);
      for (const [side, bar] of Object.entries(bars)) {
        bar.current!.style.clipPath = `inset(${from}px ${side === "light" ? width - line : 0}px ${to}px ${side === "light" ? 0 : line}px)`;
        bar.current!.style.visibility = from + to >= tall ? "hidden" : "visible";
      }
    };
    follow();
    addEventListener("scroll", follow, { passive: true });
    addEventListener("resize", follow);
    return () => {
      removeEventListener("scroll", follow);
      removeEventListener("resize", follow);
      real.removeProperty("--bar");
    };
  }, [share]);

  return (
    <section id="light" {...stop(24, 0.42)} className="waits-[53rem] mt-section lg:waits-[calc(max(80svh,35rem)+5.5rem)]">
      <NavPicture theme="light" ref={bars.light} />
      <NavPicture theme="dark" ref={bars.dark} />
      <div ref={pane}>
        <Split share={share} onShare={setShare} className="h-160 lg:h-[80svh] lg:min-h-140 side:h-160">{(side) => <Half theme={side} />}</Split>
      </div>
      <div className="page relative flex flex-wrap items-center gap-x-12 gap-y-4 bg-page py-5">
        <div className="flex items-center gap-4"><span className="text-soft">Liquid</span><LiquidPicker /></div>
        <div className="flex items-center gap-4"><span className="text-soft">Reflections</span><Segmented label="Reflections" choices={ROOMS} value={room} onChange={(next) => setLook({ room: next })} /></div>
        <div className="flex items-center gap-4 lg:ml-auto">
          <span className="text-soft">Background</span>
          <Segmented label="Background of the whole page" choices={{ light: "Bright field", dark: "Dark field" }} value={theme} onChange={(next) => sweep(next)} />
        </div>
      </div>
    </section>
  );
}
