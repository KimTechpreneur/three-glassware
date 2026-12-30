/** A promise together with the function that ends it. */
export function later<T = void>() {
  let end!: (value: T) => void;
  const ended = new Promise<T>((done) => { end = done; });
  return { ended, end };
}
