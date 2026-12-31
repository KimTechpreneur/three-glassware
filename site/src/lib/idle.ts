export const nextFrame = () => new Promise(requestAnimationFrame);

/** Waits until the browser has nothing better to do. */
export const idle = () => new Promise<void>((done) => ("requestIdleCallback" in window ? requestIdleCallback(() => done(), { timeout: 1500 }) : setTimeout(done, 200)));
