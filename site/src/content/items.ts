import type { Specimen } from "@/stage/acts/specimen.ts";

export interface Item {
  /** Its address below `/items/`. */
  slug: string;
  title: string;
  line: string;
  /** Name of the class in the kit. */
  name: "Beaker" | "ConicalFlask" | "Burette" | "Pipette";
  /** What it is marked to, in mL, and its height in metres. */
  marked: number;
  height: number;
  /** The part that a card shows, in metres. Long items are cut where their tap or bulb is. */
  view: { height: number; y: number };
  /** What a visitor can do with it, besides filling it. */
  control: "Tilt" | "Tap" | "Release";
}

export const ITEMS: Item[] = [
  {
    slug: "beaker", title: "Beaker", name: "Beaker", marked: 200, height: 0.083, view: { height: 0.11, y: 0.044 }, control: "Tilt",
    line: "For holding and pouring. The lip keeps the stream in one place.",
  },
  {
    slug: "erlenmeyer-flask", title: "Erlenmeyer (conical) flask", name: "ConicalFlask", marked: 150, height: 0.1435, view: { height: 0.175, y: 0.076 }, control: "Tilt",
    line: "For mixing. The narrow neck keeps the liquid in.",
  },
  {
    slug: "burette", title: "Burette (buret)", name: "Burette", marked: 50, height: 0.612, view: { height: 0.19, y: 0.062 }, control: "Tap",
    line: "For adding a little at a time. Has a tap that turns.",
  },
  {
    slug: "pipette", title: "Pipette (pipet)", name: "Pipette", marked: 25, height: 0.498, view: { height: 0.235, y: 0.275 }, control: "Release",
    line: "For moving one exact volume. Comes with its rubber filler.",
  },
];

/** Puts an item on the stage. The kit and Three.js load on the first call. */
export async function specimen({ name, marked, view }: Item): Promise<Specimen> {
  const [kit, { Specimen }] = await Promise.all([import("three-glassware"), import("@/stage/acts/specimen.ts")]);
  return new Specimen(new kit[name](), marked, view);
}
