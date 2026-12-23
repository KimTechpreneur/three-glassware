import type { ReactNode } from "react";
import { ITEMS } from "@/content/items.ts";
import { SCENES } from "@/content/scenes.ts";
import { Home } from "@/pages/home.tsx";
import { ItemPage } from "@/pages/item.tsx";
import { Items } from "@/pages/items.tsx";
import { Kit } from "@/pages/kit.tsx";
import { Missing } from "@/pages/missing.tsx";
import { ScenePage } from "@/pages/scene.tsx";

export interface Route { path: string; title: string; description: string; page: ReactNode; hidden?: boolean }

const ABOUT = "14 pieces of lab glassware for Three.js, from beakers to burettes. Set a volume in mL and the liquid finds its height, pours when you tip it and drips from a tap.";

/** Every page of the site. Each one becomes its own HTML file, so GitHub Pages needs no server. */
export const ROUTES: Route[] = [
  { path: "", title: "three-glassware: lab glassware for Three.js", description: ABOUT, page: <Home /> },
  { path: "items/", title: "All items · three-glassware", description: "All 14 pieces of lab glassware for Three.js with their sizes and the code that makes them.", page: <Items /> },
  ...ITEMS.map((item) => ({
    path: `items/${item.slug}/`, title: `${item.title} · three-glassware`, description: item.description, page: <ItemPage item={item} />,
  })),
  ...SCENES.map((scene) => ({
    path: `scenes/${scene.name}/`, title: `${scene.title} · three-glassware`, description: `${scene.title} for React and Three.js. ${scene.line}.`, page: <ScenePage {...scene} />,
  })),
  { path: "kit/", title: "Components · three-glassware", description: "Every part of this site in all its states.", page: <Kit />, hidden: true },
  { path: "404.html", title: "Not found · three-glassware", description: ABOUT, page: <Missing />, hidden: true },
];

/** The page at an address below the base path. */
export const routeAt = (path: string) => ROUTES.find((route) => route.path === path || route.path === `${path}/`) ?? ROUTES[ROUTES.length - 1];
