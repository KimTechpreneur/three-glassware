import assert from "node:assert/strict";

/** A seeded source of numbers from 0 to 1, so a failure comes back on every run. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export type Random = ReturnType<typeof seeded>;
export const between = (random: Random, low: number, high: number) => low + random() * (high - low);

/** Every value that is one step simpler: a list item less, or a shorter number. */
function* simpler(value: unknown): Generator<unknown> {
  if (typeof value === "number") {
    for (const next of [0, 1, Number(value.toPrecision(1)), Number(value.toPrecision(3))])
      if (String(next).length < String(value).length) yield next;
    return;
  }
  if (Array.isArray(value)) for (let i = 0; i < value.length; i++) yield value.filter((_, at) => at !== i);
  if (typeof value !== "object" || value === null) return;
  for (const [key, part] of Object.entries(value))
    for (const next of simpler(part)) yield Array.isArray(value) ? value.map((own, at) => (at === Number(key) ? next : own)) : { ...value, [key]: next };
}

function failure<T>(example: T, check: (example: T) => void) {
  try {
    check(example);
  } catch (error) {
    return (error as Error).message;
  }
}

/** Runs `check` on many examples. On failure, reports the smallest example that still fails and passes `valid`. */
export function forAll<T>(runs: number, make: (random: Random) => T, check: (example: T) => void, valid: (example: T) => boolean = () => true) {
  const random = seeded(1);
  for (let run = 0; run < runs; run++) {
    let smallest = make(random), message = failure(smallest, check);
    if (message === undefined) continue;
    for (let shrunk = true; shrunk;) {
      shrunk = false;
      for (const next of simpler(smallest) as Generator<T>) {
        const found = valid(next) ? failure(next, check) : undefined;
        if (found === undefined) continue;
        [smallest, message, shrunk] = [next, found, true];
        break;
      }
    }
    assert.fail(`run ${run}: ${message}\nsmallest example: ${JSON.stringify(smallest)}`);
  }
}
