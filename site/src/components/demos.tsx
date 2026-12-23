import { useEffect, useState } from "react";
import type { Dripping } from "@/stage/acts/dripping.ts";
import type { Mixing } from "@/stage/acts/mixing.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";
import { LIQUIDS } from "@/content/liquids.ts";
import { ITEMS, specimen } from "@/content/items.ts";
import { useTheme } from "@/lib/look.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { LiveNumber } from "./live-number.tsx";
import { Cell } from "./ui/bento.tsx";
import { Figure } from "./ui/figure.tsx";
import { Slider } from "./ui/slider.tsx";
import { View } from "./view.tsx";

/** Volume of one drop, in mL. */
const DROP = 0.05;
/** The most a beaker may tip here before it would pour, in degrees. */
const LEAN = 38;

const dripping = async () => {
  const { Dripping } = await import("@/stage/acts/dripping.ts"), act = new Dripping("burette");
  act.cut({ y: 0.152, height: 0.07, width: 0.03, pitch: 0.05, yaw: 0 });
  return act;
};

/** A tap to open, with the drops counted as they land. */
export function Drops({ className }: { className?: string }) {
  const [act, setAct] = useState<Dripping>(), [open, setOpen] = useState(0);
  useLiquidColour(act);
  return (
    <Cell
      className={className} title="Twenty drops make one mL" line="Open the tap a little and each drop carries 0.05 mL. From 0.4 mL a second they join into a stream."
      stage={<View act={dripping} onAct={setAct} still="drops" label="The tip of a burette with a drop on it." className="absolute inset-0" />}
    >
      <div className="flex gap-10">
        <Figure caption="drops"><LiveNumber act={act} read={({ to }) => to.volume / DROP} digits={0} start={0} /></Figure>
        <Figure caption="mL in the flask"><LiveNumber act={act} read={({ to }) => to.volume} digits={2} start={0} /></Figure>
      </div>
      <Slider
        label="Tap" value={open} max={0.2} step={0.01} format={(share) => (share ? `${(share * 3).toFixed(2)} mL/s` : "Closed")}
        onChange={(share) => {
          setOpen(share);
          if (act) act.open = share;
        }}
      />
    </Cell>
  );
}

const beaker = () => specimen(ITEMS[0], ITEMS[0].view);

/** A beaker to tip. */
export function Level({ className }: { className?: string }) {
  const [act, setAct] = useState<Specimen>(), [tilt, setTilt] = useState(0);
  useLiquidColour(act);
  return (
    <Cell
      className={className} title="The surface stays level" line="However far you tip the glass."
      stage={<View act={beaker} onAct={setAct} still="beaker" label="A beaker, half full." className="absolute inset-0" />}
    >
      <Slider
        label="Tilt" value={tilt} max={LEAN} step={1} format={(degrees) => `${degrees}°`}
        onChange={(degrees) => {
          setTilt(degrees);
          act?.tip((degrees * Math.PI) / 180);
        }}
      />
    </Cell>
  );
}

const mixing = async () => new (await import("@/stage/acts/mixing.ts")).Mixing(LIQUIDS.blue.dark);

/** Pink with a little blue in it. */
export function Mix({ className }: { className?: string }) {
  const [act, setAct] = useState<Mixing>(), [blue, setBlue] = useState(0), pink = LIQUIDS.pink[useTheme()];
  useEffect(() => act?.mix(pink, blue), [act, pink, blue]);
  return (
    <Cell
      className={className} title="Colours mix by volume" line={blue ? `${blue} mL of blue in 100 mL of pink.` : "Add some blue to 100 mL of pink."}
      stage={<View act={mixing} onAct={setAct} still="mix" label="A beaker of pink liquid." className="absolute inset-0" />}
    >
      <Slider label="Blue" value={blue} max={75} step={1} format={(volume) => `${volume} mL`} onChange={setBlue} />
    </Cell>
  );
}
