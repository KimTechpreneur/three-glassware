import { Box3 } from "three";
import type { Plugin } from "vite";
import * as kit from "../../src/index.ts";
import { SIZES, type ItemName, type Measure } from "../src/content/sizes.ts";

const NAME = "virtual:measures";

function measure(name: ItemName, size: number): Measure {
  const item = new (kit[name] as new (size: number) => kit.Vessel)(size), { min, max } = new Box3().setFromObject(item, true);
  return { brim: Number(item.capacity.toFixed(1)), low: Number(min.y.toFixed(4)), high: Number(max.y.toFixed(4)) };
}

/** Takes the numbers on the pages from the kit itself while the site is built, so that no page can state a wrong one. */
export const measures = (): Plugin => ({
  name: "measures",
  resolveId: (id) => (id === NAME ? `\0${NAME}` : undefined),
  load: (id) => {
    if (id !== `\0${NAME}`) return;
    const all = Object.entries(SIZES).map(([name, sizes]) => [name, Object.fromEntries(sizes.map((size) => [size, measure(name as ItemName, size)]))]);
    return `export default ${JSON.stringify(Object.fromEntries(all))}`;
  },
});
