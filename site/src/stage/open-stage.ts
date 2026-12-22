import { createContext } from "react";
import type { Stage } from "./stage.ts";

/** The page's stage, or nothing when the browser cannot show 3D. */
export type Opening = Promise<Stage | undefined>;

export const StageContext = createContext<Opening | undefined>(undefined);

const idle = () => new Promise<void>((done) => ("requestIdleCallback" in window ? requestIdleCallback(() => done(), { timeout: 1500 }) : setTimeout(done, 200)));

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
