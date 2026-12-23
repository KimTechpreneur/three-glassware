/// <reference types="vite/client" />

declare module "*?snippet" {
  const snippet: import("./content/snippet.ts").Snippet;
  export default snippet;
}

declare module "virtual:measures" {
  const measures: Record<import("./content/sizes.ts").ItemName, Record<number, import("./content/sizes.ts").Measure>>;
  export default measures;
  export const TITRATION: [ml: number, pH: number][];
}
