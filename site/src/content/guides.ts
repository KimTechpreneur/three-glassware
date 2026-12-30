import { REPO } from "@/lib/base.ts";

const read = (file: string) => `${REPO}/blob/main/docs/${file}.md`;

/** The guides on GitHub, in the order to read them. */
export const GUIDES = {
  start: { title: "Getting started", href: read("getting-started") },
  items: { title: "Items", href: read("items") },
  pouring: { title: "Pouring and dripping", href: read("pouring") },
  dragging: { title: "Pick up and pour by hand", href: read("dragging") },
  titration: { title: "Build a titration", href: read("titration") },
  effects: { title: "Bubbles, steam, solids and flames", href: read("effects") },
  react: { title: "React Three Fiber", href: read("react") },
  look: { title: "How glass and liquid look", href: read("look") },
  phones: { title: "Phones", href: read("phones") },
  own: { title: "Your own glassware", href: read("your-own-glassware") },
};
