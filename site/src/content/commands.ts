import { HOME } from "@/lib/base.ts";

export const INSTALL = "npm install three-glassware three";

/** How each package manager runs a tool without installing it. */
export const RUNNERS = { npm: "npx", pnpm: "pnpm dlx", yarn: "yarn dlx", bun: "bunx --bun" };
export type Runner = keyof typeof RUNNERS;

/** Puts the file of a scene into a project. */
export const addScene = (name: string, runner: Runner) => `${RUNNERS[runner]} shadcn@latest add ${HOME}r/${name}.json`;
