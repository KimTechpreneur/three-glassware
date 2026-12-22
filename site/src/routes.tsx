import type { ReactNode } from "react";
import { ITEMS } from "@/content/items.ts";
import { Home } from "@/pages/home.tsx";
import { ItemPage } from "@/pages/item.tsx";
import { Kit } from "@/pages/kit.tsx";
import { Missing } from "@/pages/missing.tsx";

export interface Route { path: string; title: string; description: string; page: ReactNode; hidden?: boolean }

const ABOUT = "Beakers, flasks, burettes and pipettes for Three.js. Set a volume in mL and the liquid finds its height, pours when you tip it and drips from a tap.";

/** Every page of the site. Each one becomes its own HTML file, so GitHub Pages needs no server. */
export const ROUTES: Route[] = [
  { path: "", title: "three-glassware: lab glassware for Three.js", description: ABOUT, page: <Home /> },
  ...ITEMS.map((item) => ({
    path: `items/${item.slug}/`, title: `${item.title} for Three.js · three-glassware`, description: item.line, page: <ItemPage item={item} />,
  })),
  { path: "kit/", title: "Components · three-glassware", description: "Every part of this site in all its states.", page: <Kit />, hidden: true },
  { path: "404.html", title: "Not found · three-glassware", description: ABOUT, page: <Missing />, hidden: true },
];

/** The page at an address below the base path. */
export const routeAt = (path: string) => ROUTES.find((route) => route.path === path || route.path === `${path}/`) ?? ROUTES[ROUTES.length - 1];
