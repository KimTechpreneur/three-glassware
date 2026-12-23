import { useState, type ReactNode } from "react";
import { fillOf, useLiquid, useTheme } from "@/lib/look.ts";
import { useCalm } from "@/lib/use-calm.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { useLive } from "@/lib/use-live.ts";
import own from "@/snippets/own.ts?snippet";
import pouring from "@/snippets/pouring.ts?snippet";
import react from "@/snippets/pouring-react.tsx?snippet";
import type { Dripping } from "@/stage/acts/dripping.ts";
import type { Pouring } from "@/stage/acts/pouring.ts";
import { CodePanel } from "./code-panel.tsx";
import { LiquidPicker } from "./liquid-picker.tsx";
import { LiveNumber } from "./live-number.tsx";
import { NoGlass } from "./no-glass.tsx";
import { Button } from "./ui/button.tsx";
import { Figure } from "./ui/figure.tsx";
import { ScaleSlider } from "./ui/scale-slider.tsx";
import { Segmented } from "./ui/segmented.tsx";
import { View } from "./view.tsx";

const BENCHES = { beaker: "Beaker", burette: "Burette", pipette: "Pipette" };
type Kind = keyof typeof BENCHES;

const DEGREES = 180 / Math.PI;
const degrees = (value: number) => `${value}°`;

/** Pour, drip or let go: a bench to try each way the liquid moves. */
export function Playground() {
  const [kind, setKind] = useState<Kind>("beaker");
  const choice = <Segmented label="Glass" choices={BENCHES} value={kind} onChange={setKind} />;
  return kind === "beaker" ? <PourBench choice={choice} /> : <DripBench key={kind} kind={kind} choice={choice} />;
}

const Bench = ({ controls, stage }: { controls: ReactNode; stage: ReactNode }) => (
  <div className="card grid p-2 lg:grid-cols-2">
    <div className="grid content-start gap-8 p-4 order-2 md:p-8 lg:order-none">{controls}</div>
    <div className="window min-h-95 lg:min-h-130">{stage}</div>
  </div>
);

const pour = async () => new (await import("@/stage/acts/pouring.ts")).Pouring();

function PourBench({ choice }: { choice: ReactNode }) {
  const [act, setAct] = useState<Pouring>(), colour = fillOf(useLiquid(), useTheme());
  const tilt = useLive(act, (now) => Math.round(now.tilt * DEGREES), 18), early = useLive(act, (now) => Math.round(now.early * DEGREES), 39);
  const volume = useLive(act, ({ beaker }) => Math.round(beaker.volume), 150);
  const calm = useCalm(), [asked, setAsked] = useState(false);
  const play = () => {
    setAsked(true);
    act?.hold(false);
    act?.fill();
  };
  useLiquidColour(act);
  return (
    <div className="grid gap-4">
      <Bench
        stage={<View act={pour} onAct={setAct} still="pouring" label="A beaker pours into a conical flask." className="absolute inset-0" />}
        controls={<>
          {choice}
          <ScaleSlider
            label="Tilt" value={tilt} max={90} step={1} line={5} linesPerNumber={3} format={degrees} note={{ at: early, text: `pours from ${early}°` }}
            onChange={(next) => { if (act) act.tilt = next / DEGREES; }}
          />
          <div className="grid grid-cols-3 gap-4">
            <Figure caption="mL in the beaker"><LiveNumber act={act} read={({ beaker }) => beaker.volume} digits={1} start={150} /></Figure>
            <Figure caption="mL in the flask"><LiveNumber act={act} read={({ flask }) => flask.volume} digits={1} start={0} /></Figure>
            <Figure caption="mL together"><LiveNumber act={act} read={({ beaker, flask }) => beaker.volume + flask.volume} digits={1} start={150} /></Figure>
          </div>
          <LiquidPicker />
          {calm && !asked && <p className="text-soft">Motion is off. Press play to see it pour.</p>}
          <Button kind="line" size="s" className="w-fit" onClick={play}>{calm && !asked ? "Play" : "Fill it again"}</Button>
          <NoGlass />
        </>}
      />
      <CodePanel tabs={{ "Three.js": pouring, React: react, "Your own shape": own }} values={{ VOLUME: String(volume), TILT: (tilt / DEGREES).toFixed(2), COLOUR: colour }} />
    </div>
  );
}

const TIPS = {
  burette: { label: "Tap", from: "mL in the burette", to: "mL in the flask" },
  pipette: { label: "Release", from: "mL in the pipette", to: "mL in the beaker" },
};

function DripBench({ kind, choice }: { kind: "burette" | "pipette"; choice: ReactNode }) {
  const [act, setAct] = useState<Dripping>(), open = useLive(act, (now) => Math.round(now.open * 100), 0), { label, from, to } = TIPS[kind];
  useLiquidColour(act);
  return (
    <Bench
      stage={
        <View
          act={async () => new (await import("@/stage/acts/dripping.ts")).Dripping(kind)} onAct={setAct} still={kind}
          label={`A ${kind} over a glass.`} className="absolute inset-0"
        />
      }
      controls={<>
        {choice}
        <ScaleSlider
          label={label} value={open} max={100} step={1} line={5} linesPerNumber={5} format={(share) => `${share}%`}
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
