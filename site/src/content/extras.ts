import { GEAR } from "virtual:measures";
import flame from "@/snippets/flame.ts?snippet";
import flameReact from "@/snippets/flame-react.tsx?snippet";
import hotplate from "@/snippets/hotplate.ts?snippet";
import hotplateReact from "@/snippets/hotplate-react.tsx?snippet";
import plume from "@/snippets/plume.ts?snippet";
import plumeReact from "@/snippets/plume-react.tsx?snippet";
import precipitate from "@/snippets/precipitate.ts?snippet";
import precipitateReact from "@/snippets/precipitate-react.tsx?snippet";
import rack from "@/snippets/rack.ts?snippet";
import rackReact from "@/snippets/rack-react.tsx?snippet";
import rate from "@/snippets/rate.ts?snippet";
import rateReact from "@/snippets/rate-react.tsx?snippet";
import stand from "@/snippets/stand.ts?snippet";
import standReact from "@/snippets/stand-react.tsx?snippet";
import tripod from "@/snippets/tripod.ts?snippet";
import tripodReact from "@/snippets/tripod-react.tsx?snippet";
import type { ItemName } from "./sizes.ts";
import { rename, type Snippet } from "./snippet.ts";
import { SAFETY } from "./titration.ts";

export type GearName = "Stand" | "TestTubeRack" | "Tripod" | "BunsenBurner" | "Hotplate";
export type ExtraName = GearName | "Bubbles" | "Steam" | "Flame" | "Plume" | "Precipitate";

/** Something to turn or to slide. */
export interface Dial {
  label: string;
  /** What stands for its value in the code. */
  word: string;
  start: number;
  least?: number;
  most: number;
  step: number;
  /** How to show it. Without this it is a share from 0 to 1, shown in percent. */
  format?: (value: number) => string;
}

/** A piece of equipment or an effect. */
export interface Extra {
  /** Its address below `/items/`. */
  slug: string;
  /** Name of the class in the kit. */
  name: ExtraName;
  title: string;
  line: string;
  /** Other words that people look for it with. */
  words: string;
  /** For search engines. */
  description: string;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  dials: Dial[];
  /** Whether it can start again with fresh liquid. */
  restarts?: boolean;
  note?: string;
  code: Record<"Three.js" | "React", Snippet>;
  /** What it is used with. */
  pairs: (ItemName | ExtraName)[];
}

const GAS: Dial = { label: "Gas", word: "GAS", start: 0.8, most: 1, step: 0.01 };
const AIR: Dial = { label: "Air", word: "AIR", start: 0.6, most: 1, step: 0.01 };
const RATE: Dial = { label: "Rate", word: "RATE", start: 0.6, most: 1, step: 0.01 };

/** What holds the glass and heats it. */
export const EQUIPMENT: Extra[] = [
  {
    slug: "stand", name: "Stand", title: "Stand and clamp", line: "Holds a flask or a burette at any height.",
    words: "clamp retort ring",
    description: "A laboratory stand with clamps for Three.js. It closes its jaws round any flask, tube or burette.",
    label: "A round flask in the clamp of a stand.",
    dials: [{ label: "Height", word: "HEIGHT", start: 0.2, least: 0.05, most: 0.3, step: 0.01, format: (value) => `${Math.round(value * 100)}\u00a0cm` }],
    code: { "Three.js": stand, React: standReact }, pairs: ["RoundBottomFlask", "Burette", "BunsenBurner", "SeparatingFunnel"],
  },
  {
    slug: "test-tube-rack", name: "TestTubeRack", title: "Test tube rack", line: "Six places for test tubes, and pegs to dry six more.",
    words: "wood pegs",
    description: "A wooden test tube rack for Three.js, with places for six tubes of 20, 70 or 100 mL and pegs behind them.",
    label: "Test tubes in a wooden rack, each fuller than the one before.",
    dials: [{ label: "Tubes", word: "TUBES", start: 6, most: 6, step: 1, format: String }],
    code: { "Three.js": rack, React: rackReact }, pairs: ["TestTube", "Dropper", "Precipitate", "ReagentBottle"],
  },
  {
    slug: "tripod", name: "Tripod", title: "Tripod and gauze", line: "Holds glass over a flame.",
    words: "gauze heat",
    description: "A tripod with a wire gauze for Three.js, high enough for a Bunsen burner underneath.",
    label: "A beaker on a tripod, over a burner.",
    dials: [GAS],
    code: { "Three.js": tripod, React: tripodReact }, pairs: ["BunsenBurner", "Beaker", "Bubbles", "WatchGlass"],
  },
  {
    slug: "bunsen-burner", name: "BunsenBurner", title: "Bunsen burner", line: "The valve turns with the gas. Goes with a flame.",
    words: "gas fire heat",
    description: "A Bunsen burner for Three.js. Its valve turns with the gas, and it knows where the flame stands.",
    label: "A Bunsen burner with a blue flame.",
    dials: [GAS],
    code: { "Three.js": rename(flame, { AIR: "0.6" }), React: rename(flameReact, { AIR: "0.6" }) }, pairs: ["Flame", "Tripod", "Stand", "RoundBottomFlask"],
  },
  {
    slug: "hotplate", name: "Hotplate", title: "Hotplate with stirrer", line: "One knob for heat, and one for the stirring bar.",
    words: "magnetic heat stirring",
    description: "A hotplate with a magnetic stirrer for Three.js. Turn a knob and the stirring bar spins in the glass.",
    label: "A beaker on a hotplate, with a stirring bar in it.",
    dials: [{ label: "Heat", word: "HEAT", start: 0.5, most: 1, step: 0.01 }, { label: "Stir", word: "STIR", start: 0.2, most: 1, step: 0.01 }],
    code: { "Three.js": hotplate, React: hotplateReact }, pairs: ["Beaker", "ConicalFlask", "Steam", "Bubbles"],
  },
];

/** What happens in the glass and over it. */
export const EFFECTS: Extra[] = [
  {
    slug: "bubbles", name: "Bubbles", title: "Bubbles", line: "From a gentle fizz to a rolling boil.",
    words: "boil fizz gas",
    description: "Bubbles for Three.js that form on the glass, rise through the liquid and burst at the surface.",
    label: "Bubbles rise in a beaker.",
    dials: [RATE], code: { "Three.js": rate, React: rateReact }, pairs: ["Steam", "Beaker", "Hotplate", "Flame"],
  },
  {
    slug: "steam", name: "Steam", title: "Steam", line: "Vapour that leaves by the mouth of the glass.",
    words: "vapour smoke boil",
    description: "Steam for Three.js that gathers over hot liquid and leaves by the mouth of a beaker or a flask.",
    label: "Steam rises from a beaker.",
    dials: [RATE],
    code: { "Three.js": rename(rate, { Bubbles: "Steam", bubbles: "steam" }), React: rename(rateReact, { Bubbles: "Steam" }) },
    pairs: ["Bubbles", "Beaker", "Hotplate", "Tripod"],
  },
  {
    slug: "flame", name: "Flame", title: "Flame", line: "Yellow with the air shut, and blue with it open.",
    words: "fire burner heat",
    description: "The flame of a Bunsen burner for Three.js, from a yellow safety flame to a blue cone, with gas and air to set.",
    label: "The flame of a Bunsen burner.",
    dials: [GAS, { ...AIR, start: 0.75 }], code: { "Three.js": flame, React: flameReact }, pairs: ["BunsenBurner", "Tripod", "Stand", "Bubbles"],
  },
  {
    slug: "plume", name: "Plume", title: "Plume of colour", line: "Colour that sinks and folds where a drop lands.",
    words: "diffusion ink dye mixing",
    description: "Colour that sinks and folds into water where drops land, for Three.js.",
    label: "A dropper lets drops of colour fall into a beaker of water.",
    dials: [{ label: "Squeeze", word: "SQUEEZE", start: 0.3, most: 1, step: 0.01 }], restarts: true,
    code: { "Three.js": plume, React: plumeReact }, pairs: ["Dropper", "Beaker", "Pipette", "Precipitate"],
  },
  {
    slug: "precipitate", name: "Precipitate", title: "Settling solid (precipitate)", line: "A solid that clouds the liquid and sinks.",
    words: "salt cloudy milk",
    description: "A precipitate for Three.js: when two solutions make a solid, it clouds the liquid and settles on the floor of the glass.",
    label: "Salt solution drips into silver nitrate, and a white solid forms.",
    dials: [{ label: "Tap", word: "OPEN", start: 0.4, most: 1, step: 0.01 }], restarts: true, note: SAFETY,
    code: { "Three.js": precipitate, React: precipitateReact }, pairs: ["Burette", "Beaker", "TestTubeRack", "Plume"],
  },
];

export const EXTRAS = [...EQUIPMENT, ...EFFECTS];

export const read = ({ format }: Dial, value: number) => (format ? format(value) : `${Math.round(value * 100)}%`);

/** How tall a piece of equipment is, in cm. */
export const tallOf = (name: ExtraName) => (name in GEAR ? `${Math.round(GEAR[name as GearName] * 100)}\u00a0cm` : undefined);
