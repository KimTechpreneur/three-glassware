import stage from "../../../registry/glass-stage.tsx?snippet";
import shelf from "../../../registry/glassware-shelf.tsx?snippet";
import pouring from "../../../registry/pouring-beaker.tsx?snippet";
import type { Snippet } from "./snippet.ts";

export type SceneName = "pouring-beaker" | "glassware-shelf";
export interface ReadyScene { name: SceneName; title: string; line: string; files: Record<string, Snippet> }

/** Scenes from the `registry` folder that go into a project with one command. */
export const SCENES: ReadyScene[] = [
  { name: "pouring-beaker", title: "Pouring beaker", line: "It pours in your primary colour, and not a drop misses", files: { "pouring-beaker.tsx": pouring, "glass-stage.tsx": stage } },
  { name: "glassware-shelf", title: "Shelf of glassware", line: "Beakers and flasks in your chart colours", files: { "glassware-shelf.tsx": shelf, "glass-stage.tsx": stage } },
];
