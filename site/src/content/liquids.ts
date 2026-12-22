/** The liquids a visitor can choose. The fills match `tokens.css`, and the first one is the start. */
export const LIQUIDS = {
  pink: { name: "Phenolphthalein pink", light: "#d3126b", dark: "#e2156f" },
  blue: { name: "Copper sulfate blue", light: "#0a6fb8", dark: "#0a6fb8" },
  orange: { name: "Methyl orange", light: "#e2560a", dark: "#e2560a" },
  green: { name: "Nickel sulfate green", light: "#1f7a4d", dark: "#1f7a4d" },
  water: { name: "Water", light: "#f4f7fc", dark: "#f4f7fc" },
} as const;

export type Liquid = keyof typeof LIQUIDS;
