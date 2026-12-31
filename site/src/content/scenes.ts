import { SAFETY } from "./titration.ts";

export type SceneName = "pouring-beaker" | "titration" | "boiling-flask" | "glassware-shelf";
/** `tall` scenes bring controls of their own below the glass, which is 24rem high there. */
export interface ReadyScene { name: SceneName; title: string; line: string; words: string; tall?: boolean; note?: string }

/** Scenes from the `registry` folder that go into a project with one command. */
export const SCENES: ReadyScene[] = [
  { name: "pouring-beaker", title: "Pouring beaker", line: "It pours in your primary colour, and not a drop misses", words: "react shadcn" },
  { name: "titration", title: "Titration", line: "Turn the tap, read the pH and stop at pink", words: "react shadcn ph acid base burette", tall: true, note: SAFETY },
  { name: "boiling-flask", title: "Boiling flask", line: "Flame, bubbles and steam, with one dial for the heat", words: "react shadcn boil", tall: true },
  { name: "glassware-shelf", title: "Shelf of glassware", line: "Beakers and flasks in your chart colours", words: "react shadcn chart" },
];
