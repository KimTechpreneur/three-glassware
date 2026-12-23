import { createContext } from "react";
import { idle } from "@/lib/idle.ts";
import type { Stage } from "./stage.ts";

/** The page's stage, or nothing when the browser cannot show 3D. */
export type Opening = Promise<Stage | undefined>;

export const StageContext = createContext<Opening | undefined>(undefined);

/** Loads Three.js once the page itself is ready, then starts the stage on `canvas`. */
export async function openStage(canvas: HTMLCanvasElement): Opening {
  await idle();
  const { Stage } = await import("./stage.ts");
  try {
    return new Stage(canvas);
  } catch {
    document.documentElement.dataset.flat = "";
  }
}
