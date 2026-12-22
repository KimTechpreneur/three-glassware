import beaker from "@/snippets/beaker.ts?snippet";
import burette from "@/snippets/burette.ts?snippet";
import conicalFlask from "@/snippets/conical-flask.ts?snippet";
import pipette from "@/snippets/pipette.ts?snippet";
import beakerReact from "@/snippets/beaker-react.tsx?snippet";
import buretteReact from "@/snippets/burette-react.tsx?snippet";
import conicalFlaskReact from "@/snippets/conical-flask-react.tsx?snippet";
import pipetteReact from "@/snippets/pipette-react.tsx?snippet";
import type { Specimen, SpecimenView } from "@/stage/acts/specimen.ts";

export interface Item {
  /** Its address below `/items/`. */
  slug: string;
  title: string;
  /** What to call it in a sentence. */
  short: string;
  line: string;
  /** For search engines. */
  description: string;
  /** Name of the class in the kit. */
  name: "Beaker" | "ConicalFlask" | "Burette" | "Pipette";
  /** What it is marked to and what it holds to the brim, in mL, and its height in metres. */
  marked: number;
  brim: number;
  height: number;
  /** Its scale on the page, in mL: the distance between two lines, how many lines there are to a number, and the smallest step. */
  scale: [line: number, linesPerNumber: number, step: number];
  /** The part that a card shows, in metres. Long items are cut where their tap or bulb is. */
  view: { height: number; y: number };
  /** What a visitor can do with it, besides filling it. */
  control: "Tilt" | "Tap" | "Release";
  /** The code that makes it, by the name of its tab. */
  code: Record<string, { text: string; html: string }>;
  /** Addresses of two items to use it with. */
  pairs: string[];
}

export const ITEMS: Item[] = [
  {
    slug: "beaker", title: "Beaker", short: "beaker", name: "Beaker", marked: 200, brim: 219, height: 0.083, scale: [10, 5, 1], view: { height: 0.128, y: 0.052 },
    line: "For holding and pouring. The lip keeps the stream in one place.",
    description: "A 200 mL glass beaker for Three.js. Set its volume, tip it and it pours over its lip.",
    control: "Tilt", code: { "Three.js": beaker, React: beakerReact }, pairs: ["conical-flask", "pipette"],
  },
  {
    slug: "conical-flask", title: "Erlenmeyer (conical) flask", short: "flask", name: "ConicalFlask", marked: 150, brim: 231, height: 0.1435,
    scale: [5, 5, 1], view: { height: 0.175, y: 0.076 },
    line: "For mixing. The narrow neck keeps the liquid in while you swirl.",
    description: "A 150 mL Erlenmeyer flask, also called a conical flask, for Three.js. Fills to the right height at any volume.",
    control: "Tilt", code: { "Three.js": conicalFlask, React: conicalFlaskReact }, pairs: ["burette", "beaker"],
  },
  {
    slug: "burette", title: "Burette (buret)", short: "burette", name: "Burette", marked: 50, brim: 59, height: 0.612, scale: [1, 10, 0.1], view: { height: 0.19, y: 0.082 },
    line: "For adding a little at a time. Has a tap that turns.",
    description: "A 50 mL burette, or buret, for Three.js. Its tap lets out drops of 0.05 mL, and its scale reads to 0.1 mL.",
    control: "Tap", code: { "Three.js": burette, React: buretteReact }, pairs: ["conical-flask", "pipette"],
  },
  {
    slug: "pipette", title: "Pipette (pipet)", short: "pipette", name: "Pipette", marked: 25, brim: 26, height: 0.498, scale: [1, 5, 0.1], view: { height: 0.31, y: 0.145 },
    line: "For moving one exact volume. Comes with its rubber filler.",
    description: "A 25 mL pipette, or pipet, for Three.js, with a rubber filler. Fill it, move it and let it out.",
    control: "Release", code: { "Three.js": pipette, React: pipetteReact }, pairs: ["beaker", "conical-flask"],
  },
];

/** Puts an item on the stage. The kit and Three.js load on the first call. */
export async function specimen({ name, marked }: Item, view: SpecimenView): Promise<Specimen> {
  const [kit, { Specimen }] = await Promise.all([import("three-glassware"), import("@/stage/acts/specimen.ts")]);
  return new Specimen(new kit[name](), marked, view);
}
