// Just enough of a page for `Hands` to run in Node.
const pen = new Proxy({}, { get: () => () => {}, set: () => true });

export class Element extends EventTarget {
  style: Record<string, string> = { cursor: "" };
  attributes = new Map<string, string>();
  children: Element[] = [];
  previousSibling?: Element;
  textContent = "";
  captured = new Set<number>();
  /** Where it is on the page: left, top, width and height. */
  box = [0, 0, 0, 0];
  onclick?: () => void;
  onfocus?: () => void;
  onblur?: () => void;

  getContext() { return pen; }
  getAttribute(name: string) { return this.attributes.get(name); }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  append(child: Element) { this.children.push(child); }
  after(next: Element) { next.previousSibling = this; }
  remove() { this.previousSibling = undefined; }
  setPointerCapture(id: number) { this.captured.add(id); }
  getBoundingClientRect() {
    const [left, top, width, height] = this.box;
    return { left, top, width, height };
  }
}

export const calm = { matches: false };
Object.assign(globalThis, { document: { createElement: () => new Element() }, matchMedia: () => calm });
