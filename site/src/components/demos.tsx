import { useEffect, useState } from "react";
import type { Dripping } from "@/stage/acts/dripping.ts";
import type { Mixing } from "@/stage/acts/mixing.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";
import { ITEMS, specimen } from "@/content/items.ts";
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
      className={className} title="Twenty drops make about 1 mL" line="Open the tap a little and count them. The width of the tip sets their size."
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

const beaker = () => specimen(ITEMS[0]);

/** A beaker to tip. */
export function Level({ className }: { className?: string }) {
  const [act, setAct] = useState<Specimen>(), [tilt, setTilt] = useState(0);
  useLiquidColour(act);
  return (
    <Cell
      className={className} title="The surface stays level" line="However far you tip the glass. Move it fast and the liquid swings."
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

const mixing = async () => new (await import("@/stage/acts/mixing.ts")).Mixing();

/** Colours of the two liquids. Together they let green through. */
const BLUE = "#0a6fb8";
const YELLOW = "#f2c200";

/** Blue with some yellow in it. */
export function Mix({ className }: { className?: string }) {
  const [act, setAct] = useState<Mixing>(), [yellow, setYellow] = useState(45);
  useEffect(() => act?.mix(BLUE, YELLOW, yellow), [act, yellow]);
  return (
    <Cell
      className={className} title="Yellow and blue make green" line={`${yellow}\u00a0mL of yellow in 75\u00a0mL of blue. Both let green light through.`}
      stage={<View act={mixing} onAct={setAct} still="mix" label="A beaker of green liquid." className="absolute inset-0" />}
    >
      <Slider label="Yellow" value={yellow} max={75} step={1} format={(volume) => `${volume} mL`} onChange={setYellow} />
    </Cell>
  );
}
