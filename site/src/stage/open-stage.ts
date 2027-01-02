import { createContext } from "react";
import { idle, nextFrame } from "@/lib/idle.ts";
import type { Stage } from "./stage.ts";

/** The page's stage, or nothing when the browser cannot show 3D. */
export type Opening = Promise<Stage | undefined>;

export const StageContext = createContext<Opening | undefined>(undefined);

/** Loads Three.js once the page itself is painted, then starts the stage on `canvas`. */
export async function openStage(canvas: HTMLCanvasElement): Opening {
  await nextFrame();
  await idle();
  try {
    const [{ Stage }, light] = await Promise.all([import("./stage.ts"), import("./studio.ts").then(({ studio }) => studio())]);
    await nextFrame();
    return new Stage(canvas, light);
  } catch {
    document.documentElement.dataset.flat = "";
  }
}
