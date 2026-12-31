import MEASURES from "virtual:measures";
import burette from "@/snippets/burette.ts?snippet";
import buretteDrips from "@/snippets/burette-drips.ts?snippet";
import opens from "@/snippets/opens.ts?snippet";
import opensDrips from "@/snippets/opens-drips.ts?snippet";
import tips from "@/snippets/tips.ts?snippet";
import buretteReact from "@/snippets/burette-react.tsx?snippet";
import buretteDripsReact from "@/snippets/burette-drips-react.tsx?snippet";
import opensReact from "@/snippets/opens-react.tsx?snippet";
import opensDripsReact from "@/snippets/opens-drips-react.tsx?snippet";
import tipsReact from "@/snippets/tips-react.tsx?snippet";
import type { Sized, Specimen, SpecimenView } from "@/stage/acts/specimen.ts";
import type { ExtraName } from "./extras.ts";
import { isWide, SIZES, type ItemName } from "./sizes.ts";
import { rename, type Snippet } from "./snippet.ts";

type Code = Record<"Three.js" | "React", Snippet>;

export interface Item {
  /** Its address below `/items/`. */
  slug: string;
  /** Name of the class in the kit. */
  name: ItemName;
  title: string;
  /** What to call it in a sentence. */
  short: string;
  line: string;
  /** Other words that people look for it with. */
  words: string;
  /** For search engines. */
  description: string;
  /** What a visitor can do with it, besides filling it. */
  control: "Tilt" | "Tap" | "Release" | "Squeeze" | "Flow";
  cover?: "Stopper" | "Lid";
  /** The part that a card shows, in metres, for items that are too long to show whole. */
  part?: SpecimenView;
  /** Height of the picture round its surface, in metres, for an item too long to read when it shows whole. */
  close?: number;
  /** The code that makes it, by the name of its tab. */
  code: Code;
  /** The code while its tap is open, with a flask to catch what comes out. */
  open?: Code;
  /** What it holds at first, in mL. Without this it is half full. */
  start?: number;
  /** What it is used with. */
  pairs: (ItemName | ExtraName)[];
}

/** The code for an item that tips and for one that opens. `variable` is its name in the Three.js code. */
const tipping = (name: ItemName, variable: string) => ({
  "Three.js": rename(tips, { ReagentBottle: name, bottle: variable }),
  React: rename(tipsReact, { ReagentBottle: name }),
});
const opening = (name: ItemName, variable: string) => ({
  code: { "Three.js": rename(opens, { SeparatingFunnel: name, funnel: variable }), React: rename(opensReact, { SeparatingFunnel: name }) },
  open: { "Three.js": rename(opensDrips, { SeparatingFunnel: name, funnel: variable }), React: rename(opensDripsReact, { SeparatingFunnel: name, funnel: variable }) },
});

export const ITEMS: Item[] = [
  {
    slug: "beaker", name: "Beaker", title: "Beaker", short: "beaker", control: "Tilt",
    line: "For holding and pouring. The lip keeps the stream in one place.",
    words: "lip jug",
    description: "Glass beakers from 50 to 1000 mL for Three.js. Set the volume, tip one and it pours over its lip.",
    code: tipping("Beaker", "beaker"), pairs: ["ConicalFlask", "MeasuringCylinder", "Hotplate", "Bubbles"],
  },
  {
    slug: "conical-flask", name: "ConicalFlask", title: "Erlenmeyer (conical) flask", short: "flask", control: "Tilt",
    line: "For mixing. The narrow neck keeps the liquid in while you swirl.",
    words: "swirl titration",
    description: "Erlenmeyer flasks, also called conical flasks, from 50 to 1000 mL for Three.js. They fill to the right height at any volume.",
    code: tipping("ConicalFlask", "flask"), pairs: ["Burette", "Beaker", "Hotplate", "Stand"],
  },
  {
    slug: "round-bottom-flask", name: "RoundBottomFlask", title: "Round bottom flask", short: "flask", control: "Tilt",
    line: "For heating. Warmth spreads evenly round a ball.",
    words: "boiling distilling",
    description: "Round bottom flasks from 50 to 2000 mL for Three.js, with the level worked out for the ball and the neck.",
    code: tipping("RoundBottomFlask", "flask"), pairs: ["Stand", "BunsenBurner", "Funnel", "Steam"],
  },
  {
    slug: "volumetric-flask", name: "VolumetricFlask", title: "Volumetric flask", short: "flask", control: "Tilt", cover: "Stopper",
    line: "For making a solution of an exact strength. Fill it to the ring.",
    words: "mark meniscus dilute",
    description: "Volumetric flasks from 50 to 1000 mL for Three.js, with a ring, a stopper and an exact volume at the mark.",
    code: tipping("VolumetricFlask", "flask"), pairs: ["Pipette", "Funnel", "Dropper", "Beaker"],
  },
  {
    slug: "measuring-cylinder", name: "MeasuringCylinder", title: "Measuring (graduated) cylinder", short: "cylinder", control: "Tilt",
    line: "For measuring any volume. Read it at eye level.",
    words: "meniscus read scale",
    description: "Measuring cylinders, or graduated cylinders, from 25 to 1000 mL for Three.js. The scale is right at every line.",
    code: tipping("MeasuringCylinder", "cylinder"), pairs: ["Beaker", "Dropper", "Pipette", "ConicalFlask"],
  },
  {
    slug: "test-tube", name: "TestTube", title: "Test tube", short: "test tube", control: "Tilt",
    line: "For trying a little of something.",
    words: "rack heat",
    description: "Test tubes of 20, 70 and 100 mL for Three.js. Fill them, tip them and pour.",
    code: tipping("TestTube", "tube"), pairs: ["TestTubeRack", "Dropper", "ReagentBottle", "Precipitate"],
  },
  {
    slug: "reagent-bottle", name: "ReagentBottle", title: "Reagent bottle", short: "bottle", control: "Tilt", cover: "Stopper",
    line: "For keeping a solution. Take the stopper out before you pour.",
    words: "lid storage",
    description: "Reagent bottles from 100 to 500 mL for Three.js, with a ground glass stopper that opens and closes.",
    code: { "Three.js": tips, React: tipsReact }, pairs: ["Beaker", "Dropper", "Funnel", "TestTube"],
  },
  {
    slug: "burette", name: "Burette", title: "Burette (buret)", short: "burette", control: "Tap", part: { height: 0.19, y: 0.082, pitch: 0 }, close: 0.2,
    line: "For adding a little at a time. Has a tap that turns.",
    words: "tap stopcock titration meniscus drops reading",
    description: "A 50 mL burette, or buret, for Three.js. Its tap lets out single drops, and its scale reads to 0.1 mL.",
    code: { "Three.js": burette, React: buretteReact }, open: { "Three.js": buretteDrips, React: buretteDripsReact }, pairs: ["ConicalFlask", "Stand", "Pipette", "Precipitate"],
  },
  {
    slug: "pipette", name: "Pipette", title: "Pipette (pipet)", short: "pipette", control: "Release", part: { height: 0.36, y: 0.168, pitch: 0 },
    line: "For moving one exact volume. Comes with its rubber filler.",
    words: "bulb filler meniscus",
    description: "A 25 mL pipette, or pipet, for Three.js, with a rubber filler. Fill it, move it and let it out.",
    ...opening("Pipette", "pipette"), pairs: ["ConicalFlask", "VolumetricFlask", "Beaker", "Burette"],
  },
  {
    slug: "dropper", name: "Dropper", title: "Dropper", short: "dropper", control: "Squeeze",
    line: "For a drop here and there. Squeeze the teat.",
    words: "pasteur teat drops",
    description: "A glass dropper with a rubber teat for Three.js. Squeeze it a little and single drops fall.",
    ...opening("Dropper", "dropper"), pairs: ["TestTube", "WatchGlass", "Plume", "Beaker"],
  },
  {
    slug: "separating-funnel", name: "SeparatingFunnel", title: "Separating funnel", short: "funnel", control: "Tap", cover: "Stopper",
    line: "Has a tap at the bottom and a stopper at the top.",
    words: "separatory stopcock",
    description: "Separating funnels from 100 to 500 mL for Three.js, with a tap that turns and a stopper.",
    ...opening("SeparatingFunnel", "funnel"), pairs: ["Beaker", "Stand", "ConicalFlask", "Funnel"],
  },
  {
    slug: "funnel", name: "Funnel", title: "Funnel", short: "funnel", control: "Flow",
    line: "For filling a narrow neck without a mess.",
    words: "filter",
    description: "Glass funnels, 35 and 70 mm wide, for Three.js. What you pour in runs out of the stem.",
    ...opening("Funnel", "funnel"), pairs: ["VolumetricFlask", "ReagentBottle", "ConicalFlask", "Stand"],
  },
  {
    slug: "petri-dish", name: "PetriDish", title: "Petri dish", short: "dish", control: "Tilt", cover: "Lid",
    line: "For growing cultures. Has a lid.",
    words: "plate agar",
    description: "A 100 mm Petri dish with a lid for Three.js.",
    code: tipping("PetriDish", "dish"), start: 20, pairs: ["Dropper", "Pipette", "WatchGlass", "TestTube"],
  },
  {
    slug: "watch-glass", name: "WatchGlass", title: "Watch glass", short: "watch glass", control: "Tilt",
    line: "For covering a beaker or drying a sample.",
    words: "lid evaporate",
    description: "Watch glasses of 60, 80 and 100 mm for Three.js.",
    code: tipping("WatchGlass", "glass"), pairs: ["Beaker", "Dropper", "Tripod", "PetriDish"],
  },
];

export const itemOf = (name: ItemName) => ITEMS.find((item) => item.name === name)!;

/** What one size of an item holds and how tall it is. `full` is the volume that a visitor can fill it to, in mL. */
export function facts(name: ItemName, size: number) {
  const { brim, low, high } = MEASURES[name][size], across = isWide(name);
  return { brim, low, high, across, full: across ? Math.floor((brim * 0.95) / 5) * 5 : size };
}

/** Puts the whole of an item in the picture. `room` is the height of the picture in heights of the item, and `stand` how far up it stands. */
export function whole(name: ItemName, size: number, room = 1.13, stand = 0.08): SpecimenView {
  const { low, high } = facts(name, size), flat = high - low < 0.03, height = Math.max(0.14, high - low) * room;
  // Flat dishes show nothing from the side, and from above their light falls further down the picture.
  return { height, y: low + height * (0.5 - stand - (flat ? 0.14 : 0)), pitch: flat ? 0.42 : 0.1 };
}

/** Makes one item. The kit and Three.js load on the first call. */
export async function make(name: ItemName, size: number = SIZES[name][0]): Promise<Sized> {
  const kit = await import("@/stage/glass.ts");
  return new (kit[name] as new (size: number) => Sized)(size);
}

/** How full an item is while nobody looks at it, from 0 to 1. */
export const atRest = ({ name, start }: Item) => (start ? start / facts(name, SIZES[name][0]).full : 0.5);

/** Puts an item on the stage. */
export async function specimen(item: Item): Promise<Specimen> {
  const { name, part } = item, [vessel, { Specimen }] = await Promise.all([make(name), import("@/stage/acts/specimen.ts")]);
  return new Specimen(vessel, facts(name, SIZES[name][0]).full, part ?? whole(name, SIZES[name][0]), { share: atRest(item) });
}
