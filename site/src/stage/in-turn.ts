import { nextFrame } from "@/lib/idle.ts";

/** Makes things one after another, a frame for each and for what follows, so that a group of glass never holds up the page. */
export async function inTurn<T extends (() => unknown)[]>(...makers: T) {
  const made: unknown[] = [];
  for (const make of makers) {
    await nextFrame();
    made.push(make());
  }
  await nextFrame();
  return made as { [K in keyof T]: ReturnType<T[K]> };
}
