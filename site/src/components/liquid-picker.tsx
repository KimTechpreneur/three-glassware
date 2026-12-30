import { LIQUIDS, type Liquid } from "@/content/liquids.ts";
import { setLook, useLiquid, useTheme } from "@/lib/look.ts";
import { Swatches } from "./ui/swatches.tsx";

const names = Object.keys(LIQUIDS) as Liquid[];

/** Changes the liquid in every glass on the page. */
export function LiquidPicker() {
  const theme = useTheme(), liquid = useLiquid();
  return (
    <div className="flex flex-wrap items-center gap-x-4">
      <Swatches label="Liquid" value={liquid} onChange={(next) => setLook({ liquid: next })} choices={names.map((name) => ({ value: name, name: LIQUIDS[name].name, colour: LIQUIDS[name][theme] }))} />
      <span className="text-small text-soft">{LIQUIDS[liquid].name}</span>
    </div>
  );
}
