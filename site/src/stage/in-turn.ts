import { nextFrame } from "@/lib/idle.ts";

/** Makes things one after another, with a frame after each, so that a group of glass never holds up the page. */
export async function inTurn<T extends (() => unknown)[]>(...makers: T) {
  const made: unknown[] = [];
  for (const make of makers) {
    made.push(make());
    await nextFrame();
  }
  return made as { [K in keyof T]: ReturnType<T[K]> };
}
