export type SceneName = "pouring-beaker" | "glassware-shelf";
export interface ReadyScene { name: SceneName; title: string; line: string }

/** Scenes from the `registry` folder that go into a project with one command. */
export const SCENES: ReadyScene[] = [
  { name: "pouring-beaker", title: "Pouring beaker", line: "It pours in your primary colour, and not a drop misses" },
  { name: "glassware-shelf", title: "Shelf of glassware", line: "Beakers and flasks in your chart colours" },
];
