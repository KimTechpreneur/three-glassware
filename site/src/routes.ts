import { createElement, type ReactNode } from "react";
import { EXTRAS } from "@/content/extras.ts";
import { ITEMS } from "@/content/items.ts";
import { SCENES } from "@/content/scenes.ts";

export interface Route { path: string; title: string; description: string; page: () => Promise<ReactNode>; hidden?: boolean }

const ABOUT = "14 pieces of lab glassware for Three.js, from beakers to burettes. Set a volume in mL and the liquid finds its height, pours when you tip it and drips from a tap.";

/** Every page of the site. Each one becomes its own HTML file, so GitHub Pages needs no server, and loads its own code. */
export const ROUTES: Route[] = [
  { path: "", title: "three-glassware: lab glassware for Three.js", description: ABOUT, page: async () => createElement((await import("@/pages/home.tsx")).Home) },
  { path: "items/", title: "All items · three-glassware", description: "All 14 pieces of lab glassware for Three.js, with equipment to hold and heat them, five effects, and the code that makes each one.", page: async () => createElement((await import("@/pages/items.tsx")).Items) },
  ...ITEMS.map((item) => ({
    path: `items/${item.slug}/`, title: `${item.title} · three-glassware`, description: item.description, page: async () => createElement((await import("@/pages/item.tsx")).ItemPage, { item }),
  })),
  ...EXTRAS.map((extra) => ({
    path: `items/${extra.slug}/`, title: `${extra.title} · three-glassware`, description: extra.description, page: async () => createElement((await import("@/pages/extra.tsx")).ExtraPage, { extra }),
  })),
  ...SCENES.map((scene) => ({
    path: `scenes/${scene.name}/`, title: `${scene.title} · three-glassware`, description: `${scene.title} for React and Three.js. ${scene.line}.`, page: async () => createElement((await import("@/pages/scene.tsx")).ScenePage, scene),
  })),
  { path: "kit/", title: "Components · three-glassware", description: "Every part of this site in all its states.", page: async () => createElement((await import("@/pages/kit.tsx")).Kit), hidden: true },
  { path: "404.html", title: "Not found · three-glassware", description: ABOUT, page: async () => createElement((await import("@/pages/missing.tsx")).Missing), hidden: true },
];

/** The page at an address below the base path. */
export const routeAt = (path: string) => ROUTES.find((route) => route.path === path || route.path === `${path}/`) ?? ROUTES[ROUTES.length - 1];
