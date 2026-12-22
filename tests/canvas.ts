// Printed scales need a canvas, which Node does not have.
const pen = new Proxy({}, { get: () => () => {}, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });
