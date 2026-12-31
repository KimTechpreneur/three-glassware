/** Makes things one after another, a frame for each, so that a group of glass never holds up the page. */
export async function inTurn<T extends (() => unknown)[]>(...makers: T) {
  const made: unknown[] = [];
  for (const make of makers) {
    await new Promise(requestAnimationFrame);
    made.push(make());
  }
  return made as { [K in keyof T]: ReturnType<T[K]> };
}
