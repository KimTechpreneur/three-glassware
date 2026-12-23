import { Box3 } from "three";
import type { Plugin } from "vite";
import * as kit from "../../src/index.ts";
import type { GearName } from "../src/content/extras.ts";
import { SIZES, type ItemName, type Measure } from "../src/content/sizes.ts";
import { ACID, DROP, flaskAfter, MOST } from "../src/content/titration.ts";

const NAME = "virtual:measures";

function measure(name: ItemName, size: number): Measure {
  const item = new (kit[name] as new (size: number) => kit.Vessel)(size), { min, max } = new Box3().setFromObject(item, true);
  return { brim: Number(item.capacity.toFixed(1)), low: Number(min.y.toFixed(4)), high: Number(max.y.toFixed(4)) };
}

/** Heights of the equipment, in metres. */
const GEAR: GearName[] = ["Stand", "TestTubeRack", "Tripod", "BunsenBurner", "Hotplate"];
const tall = (name: GearName) => Number(new Box3().setFromObject(new kit[name](), true).max.y.toFixed(3));

/** Volume added and pH, close together where the curve is steep. */
function titrate() {
  const volumes: number[] = [];
  for (let ml = 0; ml < MOST; ml += Math.abs(ml - ACID) < 1.4 ? DROP : 0.5) volumes.push(ml);
  return [...volumes, MOST].map((ml) => [Number(ml.toFixed(2)), Number(flaskAfter(ml, kit.Solution).pH.toFixed(2))]);
}

/** Takes the numbers on the pages from the kit itself while the site is built, so that no page can state a wrong one. */
export const measures = (): Plugin => ({
  name: "measures",
  resolveId: (id) => (id === NAME ? `\0${NAME}` : undefined),
  load: (id) => {
    if (id !== `\0${NAME}`) return;
    const all = Object.entries(SIZES).map(([name, sizes]) => [name, Object.fromEntries(sizes.map((size) => [size, measure(name as ItemName, size)]))]);
    return `export default ${JSON.stringify(Object.fromEntries(all))};\nexport const GEAR = ${JSON.stringify(Object.fromEntries(GEAR.map((name) => [name, tall(name)])))};\nexport const TITRATION = ${JSON.stringify(titrate())};`;
  },
});
