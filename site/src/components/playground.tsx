import { useEffect, useRef, useState, type ReactNode } from "react";
import { GUIDES } from "@/content/guides.ts";
import { fillOf, useLiquid, useTheme } from "@/lib/look.ts";
import { useBeside, useCalm } from "@/lib/use-media.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { useLive } from "@/lib/use-live.ts";
import pouring from "@/snippets/pouring.ts?snippet";
import react from "@/snippets/pouring-react.tsx?snippet";
import type { Dripping } from "@/stage/acts/dripping.ts";
import type { Pouring } from "@/stage/acts/pouring.ts";
import { CodePanel } from "./code-panel.tsx";
import { LiquidPicker } from "./liquid-picker.tsx";
import { LiveNumber } from "./live-number.tsx";
import { NoGlass } from "./no-glass.tsx";
import { Answer } from "./ui/accordion.tsx";
import { Button } from "./ui/button.tsx";
import { Figure } from "./ui/figure.tsx";
import { ScaleSlider } from "./ui/scale-slider.tsx";
import { Segmented } from "./ui/segmented.tsx";
import { View } from "./view.tsx";

const BENCHES = { beaker: "Beaker", burette: "Burette", pipette: "Pipette" };
type Kind = keyof typeof BENCHES;

const DEGREES = 180 / Math.PI;
const degrees = (value: number) => `${value}°`;
const percent = (value: number) => `${value}%`;

/** Pour, drip or let go: a bench to try each way the liquid moves. `children` are the words above the controls. */
export function Playground({ children }: { children?: ReactNode }) {
  const [kind, setKind] = useState<Kind>("beaker");
  const intro = <>{children}<Segmented label="Glass" choices={BENCHES} value={kind} onChange={setKind} className="in-data-flat:hidden" /></>;
  return kind === "beaker" ? <PourBench intro={intro} /> : <DripBench key={kind} kind={kind} intro={intro} />;
}

/** Words, controls and code on the left, and the glass beside them for as long as they take. On small screens it comes before the controls. */
const Bench = ({ intro, stage, controls, code }: { intro: ReactNode; stage: ReactNode; controls: ReactNode; code?: ReactNode }) => (
  <div className="grid gap-y-8 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr] lg:gap-x-50">
    <div className="past grid min-w-0 gap-7 lg:pt-[max(1.5rem,calc(50svh-23rem))]">{intro}</div>
    <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
      <div data-crop={useBeside() ? undefined : ""} className="relative h-95 rounded-l border border-line md:h-120 lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)] lg:border-0">{stage}</div>
    </div>
    <div className="past min-w-0">
      <div className="grid gap-7 in-data-flat:hidden">{controls}</div>
      <NoGlass />
    </div>
    {code}
  </div>
);

export const pour = async (canvas: HTMLCanvasElement) => (await import("@/stage/acts/pouring.ts")).Pouring.make(canvas);

function PourBench({ intro }: { intro: ReactNode }) {
  const [act, setAct] = useState<Pouring>(), colour = fillOf(useLiquid(), useTheme()), calm = useCalm(), [asked, setAsked] = useState(false);
  const tilt = useLive(act, (now) => Math.min(90, Math.round(now.tilt * DEGREES)), 0), early = useLive(act, (now) => Math.round(now.early * DEGREES), 54);
  const volume = useLive(act, ({ beaker }) => Math.round(beaker.volume), 150), missed = useLive(act, (now) => Number(now.missed.toFixed(1)), 0);
  const left = useLive(act, ({ beaker, flask }) => (beaker.position.x - flask.position.x).toFixed(3), "0.096"), high = useLive(act, ({ beaker }) => beaker.position.y.toFixed(3), "0.000");
  const hint = useLive(act, (now) => now.hint, "");
  const play = () => {
    setAsked(true);
    act?.hold(false);
    act?.fill();
  };
  const tag = useRef<HTMLParagraphElement>(null);
  useLiquidColour(act);
  useEffect(() => {
    if (!act) return;
    const follow = () => {
      const { x, y, room } = act.above, half = tag.current!.firstElementChild!.clientWidth / 2 + 8;
      Object.assign(tag.current!.style, { translate: `${Math.max(half, Math.min(room - half, x))}px ${y}px`, opacity: "1" });
    };
    act.addEventListener("frame", follow);
    return () => act.removeEventListener("frame", follow);
  }, [act]);
  return (
    <Bench
      intro={intro}
      stage={<>
        <View act={pour} hands onAct={setAct} still="pouring" label="A beaker and a conical flask." className="absolute inset-0 rounded-[inherit] lg:right-[min(-1*var(--gutter),50rem-50vw-var(--gutter))]" />
        {/* Screen readers hear it from the glass itself. */}
        <p ref={tag} aria-hidden className="pointer-events-none absolute top-0 left-0 font-medium whitespace-nowrap opacity-0"><span className="absolute bottom-0 -translate-x-1/2">{hint}</span></p>
      </>}
      controls={<>
        <ScaleSlider
          label="Tilt" value={tilt} max={90} step={1} line={5} linesPerNumber={3} format={degrees} note={{ at: early, text: `pours from ${early}°` }}
          spoken={`${tilt} degrees, ${volume} mL in the beaker, ${150 - volume} mL in the flask`}
          onChange={(next) => { if (act) act.tilt = next / DEGREES; }}
        />
        <div className="grid grid-cols-3 gap-4">
          <Figure caption="mL in the beaker"><LiveNumber act={act} read={({ beaker }) => beaker.volume} digits={1} start={150} /></Figure>
          <Figure caption="mL in the flask"><LiveNumber act={act} read={({ flask }) => flask.volume} digits={1} start={0} /></Figure>
          {missed > 0
            ? <Figure caption="mL beside the flask">{missed.toFixed(1)}</Figure>
            : <Figure caption="mL with the stream"><LiveNumber act={act} read={(now) => now.together} digits={1} start={150} /></Figure>}
        </div>
        <LiquidPicker />
        {calm && !asked && <p className="text-soft">Motion is off. Press play to see it pour.</p>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button kind="line" size="s" onClick={play}>{calm && !asked ? "Play" : "Fill it again"}</Button>
          <a href={GUIDES.dragging.href} className="py-1 text-small font-medium underline decoration-line underline-offset-4 hover:decoration-ink">Read how picking up works</a>
        </div>
      </>}
      code={
        <div className="past min-w-0">
          <Answer question="The code of this scene, with your numbers">
            <p>Copy it into a scene that has an environment, because glass needs something to reflect. New to Three.js? <a href={GUIDES.start.href} className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink">Start with a whole page</a>.</p>
            <CodePanel className="mt-5" tabs={{ "Three.js": pouring, React: react }} values={{ VOLUME: String(volume), TILT: (tilt / DEGREES).toFixed(2), COLOUR: colour, LEFT: left, HIGH: high }} />
          </Answer>
        </div>
      }
    />
  );
}

const TIPS = {
  burette: { label: "Tap", from: "mL in the burette", to: "mL in the flask" },
  pipette: { label: "Release", from: "mL left", to: "mL in the beaker" },
};

function DripBench({ kind, intro }: { kind: "burette" | "pipette"; intro: ReactNode }) {
  const [act, setAct] = useState<Dripping>(), open = useLive(act, (now) => Math.round(now.open * 100), 0), { label, from, to } = TIPS[kind];
  useLiquidColour(act);
  return (
    <Bench
      intro={intro}
      stage={
        <View
          act={async () => (await import("@/stage/acts/dripping.ts")).Dripping.make(kind)} onAct={setAct} still={kind}
          label={`A ${kind} over a glass.`} className="absolute inset-0 rounded-[inherit]"
        />
      }
      controls={<>
        <ScaleSlider
          label={label} value={open} max={100} step={1} line={5} linesPerNumber={5} format={percent}
          onChange={(next) => { if (act) act.open = next / 100; }}
        />
        <div className="grid grid-cols-3 gap-4">
          <Figure caption={from}><LiveNumber act={act} read={(now) => now.from.volume} digits={2} start={0} /></Figure>
          <Figure caption={to}><LiveNumber act={act} read={(now) => now.to.volume} digits={2} start={0} /></Figure>
        </div>
        <LiquidPicker />
        <Button kind="line" size="s" className="w-fit" onClick={() => act?.fill()}>Fill it again</Button>
      </>}
    />
  );
}
