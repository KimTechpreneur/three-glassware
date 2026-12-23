import MEASURES from "virtual:measures";
import burette from "@/snippets/burette.ts?snippet";
import opens from "@/snippets/opens.ts?snippet";
import tips from "@/snippets/tips.ts?snippet";
import beakerReact from "@/snippets/beaker-react.tsx?snippet";
import buretteReact from "@/snippets/burette-react.tsx?snippet";
import opensReact from "@/snippets/opens-react.tsx?snippet";
import pipetteReact from "@/snippets/pipette-react.tsx?snippet";
import tipsReact from "@/snippets/tips-react.tsx?snippet";
import type { Sized, Specimen, SpecimenView } from "@/stage/acts/specimen.ts";
import { isWide, SIZES, type ItemName } from "./sizes.ts";
import { rename, type Snippet } from "./snippet.ts";

export interface Item {
  /** Its address below `/items/`. */
  slug: string;
  /** Name of the class in the kit. */
  name: ItemName;
  title: string;
  /** What to call it in a sentence. */
  short: string;
  line: string;
  /** For search engines. */
  description: string;
  /** What a visitor can do with it, besides filling it. */
  control: "Tilt" | "Tap" | "Release" | "Squeeze" | "Flow";
  cover?: "Stopper" | "Lid";
  /** The part that a card shows, in metres, for items that are too long to show whole. */
  part?: SpecimenView;
  /** The code that makes it, by the name of its tab. */
  code: Record<"Three.js" | "React", Snippet>;
  /** What it is used with. */
  pairs: ItemName[];
}

/** Code for items that tip and for items that open. `component` names one that the kit has no React component for yet. */
const tipping = (name: ItemName, variable: string, component?: string) => ({
  "Three.js": rename(tips, { ReagentBottle: name, bottle: variable }),
  React: component ? rename(tipsReact, { ReagentBottle: name, Bottle: component }) : rename(beakerReact, { Beaker: name }),
});
const opening = (name: ItemName, variable: string, component?: string) => ({
  "Three.js": rename(opens, { SeparatingFunnel: name, funnel: variable }),
  React: component ? rename(opensReact, { SeparatingFunnel: name, TapFunnel: component }) : pipetteReact,
});

export const ITEMS: Item[] = [
  {
    slug: "beaker", name: "Beaker", title: "Beaker", short: "beaker", control: "Tilt",
    line: "For holding and pouring. The lip keeps the stream in one place.",
    description: "Glass beakers of 50 to 1000 mL for Three.js. Set the volume, tip one and it pours over its lip.",
    code: tipping("Beaker", "beaker"), pairs: ["ConicalFlask", "MeasuringCylinder"],
  },
  {
    slug: "conical-flask", name: "ConicalFlask", title: "Erlenmeyer (conical) flask", short: "flask", control: "Tilt",
    line: "For mixing. The narrow neck keeps the liquid in while you swirl.",
    description: "Erlenmeyer flasks, also called conical flasks, of 50 to 1000 mL for Three.js. They fill to the right height at any volume.",
    code: tipping("ConicalFlask", "flask"), pairs: ["Burette", "Beaker"],
  },
  {
    slug: "measuring-cylinder", name: "MeasuringCylinder", title: "Measuring (graduated) cylinder", short: "cylinder", control: "Tilt",
    line: "For measuring a volume. The narrow tube puts the lines far apart.",
    description: "Measuring cylinders, also called graduated cylinders, of 25 to 1000 mL for Three.js, with a printed scale that is right.",
    code: tipping("MeasuringCylinder", "cylinder", "Cylinder"), pairs: ["Beaker", "ConicalFlask"],
  },
  {
    slug: "volumetric-flask", name: "VolumetricFlask", title: "Volumetric flask", short: "flask", control: "Tilt", cover: "Stopper",
    line: "For making a solution. It holds its size exactly at the ring on its neck.",
    description: "Volumetric flasks of 50 to 1000 mL with a stopper for Three.js. Each one holds its size exactly at the ring.",
    code: tipping("VolumetricFlask", "flask", "Flask"), pairs: ["Pipette", "Funnel"],
  },
  {
    slug: "burette", name: "Burette", title: "Burette (buret)", short: "burette", control: "Tap", part: { height: 0.19, y: 0.082 },
    line: "For adding a little at a time. Has a tap that turns.",
    description: "A 50 mL burette, or buret, for Three.js. Its tap lets out single drops, and its scale has a line every 0.1 mL.",
    code: { "Three.js": burette, React: buretteReact }, pairs: ["ConicalFlask", "Funnel"],
  },
  {
    slug: "pipette", name: "Pipette", title: "Pipette (pipet)", short: "pipette", control: "Release", part: { height: 0.36, y: 0.168 },
    line: "For moving one exact volume. Comes with its rubber filler.",
    description: "A 25 mL pipette, or pipet, for Three.js, with a rubber filler. Fill it, move it and let it out.",
    code: opening("Pipette", "pipette"), pairs: ["VolumetricFlask", "Beaker"],
  },
  {
    slug: "separating-funnel", name: "SeparatingFunnel", title: "Separating (separatory) funnel", short: "funnel", control: "Tap", cover: "Stopper",
    line: "For letting liquid out from below. Has a tap and a stopper.",
    description: "Separating funnels, also called separatory funnels, of 100 to 500 mL for Three.js, with a tap that turns and a stopper.",
    code: opening("SeparatingFunnel", "funnel", "TapFunnel"), pairs: ["ConicalFlask", "Beaker"],
  },
  {
    slug: "dropper", name: "Dropper", title: "Dropper", short: "dropper", control: "Squeeze",
    line: "For single drops. Squeeze the teat and they fall.",
    description: "A glass dropper with a rubber teat for Three.js. It holds 1.5 mL and lets out single drops when you squeeze it.",
    code: opening("Dropper", "dropper", "GlassDropper"), pairs: ["TestTube", "WatchGlass"],
  },
  {
    slug: "round-bottom-flask", name: "RoundBottomFlask", title: "Round bottom flask", short: "flask", control: "Tilt",
    line: "For heating. Round glass warms evenly.",
    description: "Round bottom flasks of 50 to 2000 mL for Three.js. Set the volume and the liquid finds its height in the ball.",
    code: tipping("RoundBottomFlask", "flask", "Flask"), pairs: ["SeparatingFunnel", "Funnel"],
  },
  {
    slug: "test-tube", name: "TestTube", title: "Test tube", short: "test tube", control: "Tilt",
    line: "For small amounts. Plain glass with a round bottom.",
    description: "Test tubes of 20, 70 and 100 mL for Three.js. They fill, tip and pour like the larger glass.",
    code: tipping("TestTube", "tube", "Tube"), pairs: ["Dropper", "Beaker"],
  },
  {
    slug: "reagent-bottle", name: "ReagentBottle", title: "Reagent bottle", short: "bottle", control: "Tilt", cover: "Stopper",
    line: "For keeping a liquid. Take the stopper out before you pour.",
    description: "Glass reagent bottles of 100 to 500 mL with a stopper for Three.js. Nothing leaves while the stopper is in.",
    code: tipping("ReagentBottle", "bottle", "Bottle"), pairs: ["Beaker", "Dropper"],
  },
  {
    slug: "funnel", name: "Funnel", title: "Funnel", short: "funnel", control: "Flow",
    line: "For filling narrow necks. What goes in runs out of the stem.",
    description: "Glass funnels 35 and 70 mm wide for Three.js. What you pour in runs out of the stem.",
    code: opening("Funnel", "funnel", "GlassFunnel"), pairs: ["VolumetricFlask", "Burette"],
  },
  {
    slug: "petri-dish", name: "PetriDish", title: "Petri dish", short: "dish", control: "Tilt", cover: "Lid",
    line: "For thin layers. Flat and wide, with a lid.",
    description: "A Petri dish 100 mm wide for Three.js, with a lid you can take off. It fills to a thin, level layer.",
    code: tipping("PetriDish", "dish", "Dish"), pairs: ["Dropper", "WatchGlass"],
  },
  {
    slug: "watch-glass", name: "WatchGlass", title: "Watch glass", short: "watch glass", control: "Tilt",
    line: "A shallow bowl for small amounts. It also covers a beaker.",
    description: "Watch glasses 60, 80 and 100 mm wide for Three.js. A few mL already make a wide pool.",
    code: tipping("WatchGlass", "glass", "Glass"), pairs: ["Beaker", "Dropper"],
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
  const { low, high } = facts(name, size), flat = high - low < 0.03, height = Math.max(0.12, high - low) * room;
  // Flat dishes show nothing from the side.
  return { height, y: low + height * (0.5 - stand), pitch: flat ? 0.42 : 0.1 };
}

/** Makes one item. The kit and Three.js load on the first call. */
export async function make(name: ItemName, size: number = SIZES[name][0]): Promise<Sized> {
  const kit = await import("three-glassware");
  return new (kit[name] as new (size: number) => Sized)(size);
}

/** Puts an item on the stage. */
export async function specimen({ name, part }: Item): Promise<Specimen> {
  const [vessel, { Specimen }] = await Promise.all([make(name), import("@/stage/acts/specimen.ts")]);
  return new Specimen(vessel, facts(name, SIZES[name][0]).full, part ?? whole(name, SIZES[name][0]));
}
