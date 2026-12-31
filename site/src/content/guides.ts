import { REPO } from "@/lib/base.ts";

const read = (file: string) => `${REPO}/blob/main/docs/${file}.md`;

/** The guides on GitHub, in the order to read them. `words` are others that people look for them with. */
export const GUIDES = {
  start: { title: "Getting started", href: read("getting-started"), words: "install npm setup" },
  items: { title: "Items", href: read("items"), words: "sizes volume" },
  pouring: { title: "Pouring and dripping", href: read("pouring"), words: "tap stopcock drops" },
  dragging: { title: "Pick up and pour by hand", href: read("dragging"), words: "hands drag mouse touch keyboard" },
  titration: { title: "Build a titration", href: read("titration"), words: "ph acid base indicator" },
  effects: { title: "Bubbles, steam, solids and flames", href: read("effects"), words: "boil smoke fire" },
  react: { title: "React Three Fiber", href: read("react"), words: "r3f component" },
  look: { title: "How glass and liquid look", href: read("look"), words: "meniscus light studio material" },
  phones: { title: "Phones", href: read("phones"), words: "mobile speed performance" },
  own: { title: "Your own glassware", href: read("your-own-glassware"), words: "custom profile" },
};
