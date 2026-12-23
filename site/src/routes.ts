import { createElement, type ReactNode } from "react";
import { EXTRAS } from "@/content/extras.ts";
import { ITEMS } from "@/content/items.ts";
import { SCENES } from "@/content/scenes.ts";

export interface Route {
  path: string;
  title: string;
  description: string;
  page: () => Promise<ReactNode>;
  /** Files that the page asks for one after another. The browser gets their names at once. */
  soon: string[];
  hidden?: boolean;
}

const STAGE = "src/stage/stage.ts";

const ABOUT = "14 pieces of lab glassware for Three.js, from beakers to burettes. Set a volume in mL and the liquid finds its height, pours when you tip it and drips from a tap.";

/** Every page of the site. Each one becomes its own HTML file, so GitHub Pages needs no server, and loads its own code. */
export const ROUTES: Route[] = [
  { path: "", title: "three-glassware: lab glassware for Three.js", description: ABOUT, page: async () => createElement((await import("@/pages/home.tsx")).Home), soon: ["src/pages/home.tsx", STAGE, "src/stage/acts/rail.ts"] },
  { path: "items/", title: "All items · three-glassware", description: "All 14 pieces of lab glassware for Three.js, with equipment to hold and heat them, five effects, and the code that makes each one.", page: async () => createElement((await import("@/pages/items.tsx")).Items), soon: ["src/pages/items.tsx", STAGE, "src/stage/acts/specimen.ts"] },
  ...ITEMS.map((item) => ({
    path: `items/${item.slug}/`, title: `${item.title} · three-glassware`, description: item.description, page: async () => createElement((await import("@/pages/item.tsx")).ItemPage, { item }),
    soon: ["src/pages/item.tsx", STAGE, "src/stage/acts/specimen.ts"],
  })),
  ...EXTRAS.map((extra) => ({
    path: `items/${extra.slug}/`, title: `${extra.title} · three-glassware`, description: extra.description, page: async () => createElement((await import("@/pages/extra.tsx")).ExtraPage, { extra }),
    soon: ["src/pages/extra.tsx", STAGE, "src/stage/acts/extras.ts"],
  })),
  ...SCENES.map((scene) => ({
    path: `scenes/${scene.name}/`, title: `${scene.title} · three-glassware`, description: `${scene.title} for React and Three.js. ${scene.line}.`, page: async () => createElement((await import("@/pages/scene.tsx")).ScenePage, scene),
    soon: ["src/pages/scene.tsx", STAGE],
  })),
  { path: "kit/", title: "Components · three-glassware", description: "Every part of this site in all its states.", page: async () => createElement((await import("@/pages/kit.tsx")).Kit), soon: ["src/pages/kit.tsx"], hidden: true },
  { path: "404.html", title: "Not found · three-glassware", description: ABOUT, page: async () => createElement((await import("@/pages/missing.tsx")).Missing), soon: ["src/pages/missing.tsx"], hidden: true },
];

/** The page at an address below the base path. */
export const routeAt = (path: string) => ROUTES.find((route) => route.path === path || route.path === `${path}/`) ?? ROUTES[ROUTES.length - 1];
