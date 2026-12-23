import { REPO } from "@/lib/base.ts";

const read = (file: string) => `${REPO}/blob/main/docs/${file}.md`;

/** The guides on GitHub, in the order to read them. */
export const GUIDES = {
  start: { title: "Getting started", line: "A whole page to copy, and your first pour", href: read("getting-started") },
  items: { title: "Items", line: "All 14 items, their sizes and what they can do", href: read("items") },
  pouring: { title: "Pouring and dripping", line: "Tip it, catch it, count the drops", href: read("pouring") },
  titration: { title: "Build a titration", line: "A whole experiment in about 50 lines", href: read("titration") },
  effects: { title: "Bubbles, steam, solids and flames", line: "Five effects that move by themselves", href: read("effects") },
  react: { title: "React Three Fiber", line: "The same glass as components", href: read("react") },
  look: { title: "How glass and liquid look", line: "Light, colour, marks and shade", href: read("look") },
  phones: { title: "Phones", line: "Keep it fast on a small screen", href: read("phones") },
  own: { title: "Your own glassware", line: "Draw an outline, and it pours", href: read("your-own-glassware") },
};
