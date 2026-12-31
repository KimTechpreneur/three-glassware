/** Waits until the next frame is painted, so that what follows does not hold it up. */
export const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));

/** Waits until the browser has nothing better to do. */
export const idle = () => new Promise<void>((done) => ("requestIdleCallback" in window ? requestIdleCallback(() => done(), { timeout: 1500 }) : setTimeout(done, 200)));
