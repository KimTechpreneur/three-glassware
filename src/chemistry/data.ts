// Every number here is for 25 °C. README.md in this folder gives the source of each one.

/** An absorption band: its peak in nm, its strength there in L/(mol·cm), and its spread in nm (one standard deviation). */
export type Band = readonly [peak: number, strength: number, spread: number];

/** Something dissolved, in every form it takes as it loses protons. */
export interface Species {
  /** Charge with all its protons on. */
  charge: number;
  /** pKa of each proton in turn. Leave it out for an ion that never takes or loses one. */
  pKa?: readonly number[];
  /** Heat that each of those losses takes in, in kJ/mol. */
  heat?: readonly number[];
  /** Minus the logarithm of the constant for two of these ions joining as each loses its first proton. */
  pKpair?: number;
  /** Absorption bands of each form, most protonated first. Forms after the last entry share it. */
  bands?: readonly (readonly Band[])[];
}

/** What reagents break up into. H⁺ and OH⁻ are never listed, because the charges decide how much of them there is. */
export const SPECIES = {
  Na: { charge: 1 },
  K: { charge: 1 },
  NH4: { charge: 1, pKa: [9.245], heat: [51.95] },
  Ca: { charge: 2 },
  Ba: { charge: 2 },
  Ag: { charge: 1 },
  Mn: { charge: 2 },
  Cu: { charge: 2, pKa: [7.95], pKpair: 10.43, bands: [[[800, 11.3, 100]]] },
  Fe2: { charge: 2, pKa: [9.43] },
  Fe3: { charge: 3, pKa: [2.19, 3.48], pKpair: 2.91, bands: [[], [[300, 1985, 40]]] },
  Cl: { charge: -1 },
  Br: { charge: -1 },
  I: { charge: -1 },
  NO3: { charge: -1 },
  SO4: { charge: -1, pKa: [1.987], heat: [-22.4] },
  CO3: { charge: 0, pKa: [6.351, 10.329], heat: [9.15, 14.7] },
  PO4: { charge: 0, pKa: [2.148, 7.198, 12.35], heat: [-8, 3.6, 16] },
  acetate: { charge: 0, pKa: [4.756], heat: [-0.41] },
  citrate: { charge: 0, pKa: [3.128, 4.761, 6.396], heat: [4.07, 2.23, -3.38] },
  MnO4: { charge: -1, bands: [[[527, 2400, 32]]] },
  S2O3: { charge: -2 },
  S4O6: { charge: -2 },
  // Taken as triiodide, as it is in iodine solution made with potassium iodide.
  I2: { charge: 0, bands: [[[363, 5590, 52.6]]] },
  starch: { charge: 0 },
} satisfies Record<string, Species>;

/** What one mole of each reagent gives, in moles. Starch is counted in glucose units. */
export const REAGENTS = {
  HCl: { Cl: 1 },
  HNO3: { NO3: 1 },
  H2SO4: { SO4: 1 },
  H3PO4: { PO4: 1 },
  CH3COOH: { acetate: 1 },
  citricAcid: { citrate: 1 },
  NaOH: { Na: 1 },
  KOH: { K: 1 },
  "Ca(OH)2": { Ca: 1 },
  NH3: { NH4: 1 },
  Na2CO3: { Na: 2, CO3: 1 },
  NaHCO3: { Na: 1, CO3: 1 },
  CaCO3: { Ca: 1, CO3: 1 },
  CO2: { CO3: 1 },
  CH3COONa: { Na: 1, acetate: 1 },
  NH4Cl: { NH4: 1, Cl: 1 },
  NaH2PO4: { Na: 1, PO4: 1 },
  Na2HPO4: { Na: 2, PO4: 1 },
  Na3PO4: { Na: 3, PO4: 1 },
  NaCl: { Na: 1, Cl: 1 },
  KBr: { K: 1, Br: 1 },
  KI: { K: 1, I: 1 },
  Na2SO4: { Na: 2, SO4: 1 },
  CaCl2: { Ca: 1, Cl: 2 },
  BaCl2: { Ba: 1, Cl: 2 },
  AgNO3: { Ag: 1, NO3: 1 },
  CuSO4: { Cu: 1, SO4: 1 },
  FeSO4: { Fe2: 1, SO4: 1 },
  FeCl3: { Fe3: 1, Cl: 3 },
  KMnO4: { K: 1, MnO4: 1 },
  Na2S2O3: { Na: 2, S2O3: 1 },
  I2: { I2: 1 },
  starch: { starch: 1 },
} satisfies Record<string, Record<string, number>>;

/** A solid that falls out of solution. */
export interface Solid {
  cation: string;
  /** The ion it joins, or `OH`. */
  anion: string;
  /** How many of that ion there are to one cation. */
  ratio: number;
  /** Solubility product, as its negative logarithm. */
  pKsp: number;
  /** Heat given out when it forms from its ions, in kJ/mol. */
  heat: number;
  /** Mass of one mole, in grams. */
  mass: number;
  color: string;
}

/** Solids in the order they form, the least soluble first where two share an ion. */
export const SOLIDS = {
  AgI: { cation: "Ag", anion: "I", ratio: 1, pKsp: 16.07, heat: 112.2, mass: 234.77, color: "#f0e9a8" },
  AgBr: { cation: "Ag", anion: "Br", ratio: 1, pKsp: 12.27, heat: 85.1, mass: 187.77, color: "#f3eccb" },
  AgCl: { cation: "Ag", anion: "Cl", ratio: 1, pKsp: 9.75, heat: 65.4, mass: 143.32, color: "#f7f7f7" },
  BaSO4: { cation: "Ba", anion: "SO4", ratio: 1, pKsp: 9.97, heat: 26.3, mass: 233.39, color: "#ffffff" },
  BaCO3: { cation: "Ba", anion: "CO3", ratio: 1, pKsp: 8.59, heat: -1.7, mass: 197.34, color: "#ffffff" },
  CaCO3: { cation: "Ca", anion: "CO3", ratio: 1, pKsp: 8.47, heat: -12.5, mass: 100.09, color: "#ffffff" },
  "Fe(OH)3": { cation: "Fe3", anion: "OH", ratio: 3, pKsp: 37.2, heat: 84.5, mass: 106.87, color: "#a5531f" },
  "Cu(OH)2": { cation: "Cu", anion: "OH", ratio: 2, pKsp: 18.8, heat: 55.1, mass: 97.56, color: "#6fb4e0" },
  "Fe(OH)2": { cation: "Fe2", anion: "OH", ratio: 2, pKsp: 16.31, heat: 19.9, mass: 89.86, color: "#6f8f78" },
} satisfies Record<string, Solid>;

/** A metal ion wrapped in ammonia, once enough of it is there. */
export interface Ammine {
  /** How many ammonia molecules it holds. */
  count: number;
  /** Overall formation constant, as its logarithm. */
  logK: number;
  /** Heat given out when it forms, in kJ/mol. */
  heat: number;
  bands?: readonly Band[];
}

export const AMMINES = {
  Cu: { count: 4, logK: 13.23, heat: 92.1, bands: [[600, 55, 60]] },
  Ag: { count: 2, logK: 7.23, heat: 56.3 },
} satisfies Record<string, Ammine>;

/** A reaction that runs until something is used up. */
export interface Reaction {
  uses: Readonly<Record<string, number>>;
  gives: Readonly<Record<string, number>>;
  /** Runs only below this pH. */
  below?: number;
  /** Heat given out, in kJ for the amounts above. */
  heat?: number;
}

export const REACTIONS: readonly Reaction[] = [
  { uses: { MnO4: 1, Fe2: 5 }, gives: { Mn: 1, Fe3: 5 }, below: 3, heat: 619.7 },
  { uses: { I2: 1, S2O3: 2 }, gives: { I: 2, S4O6: 1 } },
];

/** A dye that changes with pH. There is too little of it to shift the pH itself. */
export interface Indicator extends Pick<Species, "pKa" | "bands"> {
  /** The pH where its colour starts to change, and where the change is complete. */
  range: readonly [number, number];
}

export const INDICATORS = {
  phenolphthalein: { range: [8.2, 10], pKa: [9.05, 9.5], bands: [[], [], [[552, 36700, 20], [520, 17000, 30], [374, 12000, 30]]] },
  methylOrange: { range: [3.1, 4.4], pKa: [3.46], bands: [[[503, 42200, 40]], [[468, 25900, 42]]] },
  methylRed: { range: [4.4, 6.2], pKa: [5], bands: [[[524, 49400, 40], [470, 14000, 35]], [[432, 21000, 42]]] },
  bromothymolBlue: { range: [6, 7.6], pKa: [7.1], bands: [[[433, 17500, 40]], [[616, 40700, 28], [575, 18000, 32], [395, 10000, 25]]] },
  thymolBlue: { range: [8, 9.6], pKa: [1.65, 8.9], bands: [[[545, 40800, 26], [500, 20000, 36], [450, 8000, 30]], [[434, 15000, 40]], [[596, 37400, 28], [555, 17000, 32], [385, 8000, 25]]] },
  // A mix of dyes, so its bands are set by eye to its known red and blue.
  litmus: { range: [4.5, 8.3], pKa: [6.5], bands: [[[505, 20000, 50]], [[590, 30000, 32], [545, 12000, 32]]] },
} satisfies Record<string, Indicator>;

/** Dropping bottles, in mol/L of what is in them. */
export const BOTTLES = {
  phenolphthalein: { phenolphthalein: 3.1e-3 },
  methylOrange: { methylOrange: 1.5e-3 },
  methylRed: { methylRed: 7.4e-4 },
  bromothymolBlue: { bromothymolBlue: 6.4e-4 },
  thymolBlue: { thymolBlue: 8.6e-4 },
  litmus: { litmus: 2e-3 },
  universal: { thymolBlue: 1.1e-4, methylRed: 4.5e-4, bromothymolBlue: 9.6e-4, phenolphthalein: 3.1e-3 },
  starch: { starch: 0.062 },
} satisfies Record<string, Record<string, number>>;

/** Starch wraps round iodine and turns it blue black. */
export const STARCH_IODINE: { glucose: number; bands: readonly Band[] } = {
  /** Glucose units of starch that hold one iodine molecule. */
  glucose: 22,
  bands: [[590, 39000, 50]],
};
