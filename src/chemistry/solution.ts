import { balance, ESCAPE, ladder, type Balance } from "./balance.ts";
import {
  AMMINES, BOTTLES, INDICATORS, REACTIONS, REAGENTS, SOLIDS, SPECIES, STARCH_IODINE, type Ammine, type Indicator, type Solid, type Species,
} from "./data.ts";
import { linear, throughLiquid, type Absorber, type Rgb } from "./light.ts";

type Known = keyof typeof REAGENTS | keyof typeof INDICATORS;
/** Strengths in mol/L by reagent or indicator, such as `{ HCl: 0.1 }`. */
export type Recipe = { readonly [name in Known]?: number } & Readonly<Record<string, number>>;

/** A solid spread evenly through a solution. */
export interface Suspended { name: string; moles: number; grams: number; color: string }

/** Volume of one drop, in cm³. */
const DROP = 0.05;
/** Heat that warms 1 cm³ of water by 1 °C, in joules. */
const WARMING = 4.18;
/** Volume of a thousandth of a mole of gas at 25 °C and one atmosphere, in cm³. */
const MILLIMOLAR = 24.465;
/** How fast solids hide what is behind them, per cm for each gram per litre. Set by eye. */
const HIDING = 5;

// The tables are typed by their own names. These views let any name be looked up.
const reagents: Record<string, Readonly<Record<string, number>>> = REAGENTS;
const species: Record<string, Species> = SPECIES;
const solids: Record<string, Solid> = SOLIDS;
const ammines: Record<string, Ammine> = AMMINES;
const indicators: Record<string, Indicator> = INDICATORS;

/**
 * Water with things dissolved in it. Pour solutions together and the pH, colour, solids, gas and heat follow.
 * It is a model for teaching with pictures. Never plan real laboratory work with it.
 */
export class Solution {
  /** Volume in cm³. Changing it keeps the strength, as pouring some away does. */
  volume: number;
  /** In °C. The constants stay those of 25 °C. */
  temperature: number;
  /** Carbon dioxide given off so far, in cm³. */
  gas = 0;
  /** Heat given out so far, in joules. Negative when it took heat in. */
  heat = 0;
  /** How many times something was mixed in. A vessel looks here to see that its colour is out of date. */
  changes = 0;
  private strengths: Record<string, number> = {};
  private now!: Balance;

  constructor(recipe: Recipe = {}, cm3 = 0, celsius = 25) {
    // An input box gives text, which would be joined to the next volume and not added.
    this.volume = +cm3;
    this.temperature = celsius;
    for (const [name, strength] of Object.entries(recipe)) {
      const parts = reagents[name] ?? (indicators[name] && { [name]: 1 });
      if (!parts) throw new Error(`Unknown reagent "${name}"`);
      if (!(strength! >= 0)) throw new RangeError(`The strength of ${name} is ${strength}`);
      for (const part in parts) this.strengths[part] = this.strength(part) + parts[part] * strength;
    }
    this.settle();
  }

  get pH() { return this.now.pH; }

  /** Everything that has fallen out of solution. */
  get solids(): Suspended[] {
    return Object.entries(this.now.solids).map(([name, strength]) => {
      const { mass, color } = solids[name], moles = (strength * this.volume) / 1000;
      return { name, moles, grams: moles * mass, color };
    });
  }

  /** Strength of a species or an indicator in mol/L, counting all its forms and any solid it is in. */
  strength(name: string) { return this.strengths[name] ?? 0; }

  /** Amount of a species or an indicator, counted the same way. */
  moles(name: string) { return (this.strength(name) * this.volume) / 1000; }

  /** Mixes in another solution, or that many cm³ of water. */
  add(more: Solution | number): this {
    if (typeof more !== "object") return this.add(new Solution({}, more, this.temperature));
    if (!(more.volume > 0)) return this;
    const part = more.volume / (this.volume + more.volume), mix = (mine: number, theirs: number) => mine + (theirs - mine) * part;
    const content = mix(this.now.heat, more.now.heat);
    for (const name in { ...this.strengths, ...more.strengths }) this.strengths[name] = mix(this.strength(name), more.strength(name));
    this.volume += more.volume;
    this.temperature = mix(this.temperature, more.temperature);
    const given = content + this.settle() - this.now.heat;
    this.heat += given * this.volume;
    this.temperature += given / WARMING;
    return this;
  }

  /** Adds drops from an indicator bottle, or from the starch bottle. */
  drip(bottle: keyof typeof BOTTLES, drops = 3) {
    return this.add(new Solution(BOTTLES[bottle], drops * DROP, this.temperature));
  }

  /** Takes some out, and hands it over as a solution of its own. */
  take(cm3: number) {
    const portion = this.clone();
    portion.volume = Math.min(cm3, this.volume);
    this.volume -= portion.volume;
    return portion;
  }

  /** A copy that has given off no gas or heat yet. */
  clone(): Solution {
    return Object.assign(Object.create(Solution.prototype), this, { strengths: { ...this.strengths }, gas: 0, heat: 0 });
  }

  /** How much of what is behind it the solids hide over `cm` of it, from 0 to 1. */
  cloudiness(cm: number) { return 1 - Math.exp(-HIDING * this.load() * cm); }

  /** Colour of white light after `cm` of it, as linear red, green and blue from 0 to 1. */
  color(cm: number): Rgb {
    const cloud = this.cloudiness(cm), load = this.load(), tint = [0, 0, 0];
    for (const [name, strength] of Object.entries(this.now.solids)) {
      const part = (strength * solids[name].mass) / load;
      linear(solids[name].color).forEach((light, i) => { tint[i] += light * part; });
    }
    // Light that a cloud sends back has only been as deep as the cloud lets it.
    const depth = Math.min(cm, 2 / (HIDING * load));
    return throughLiquid(this.absorbers(), depth).map((light, i) => light * (1 - cloud + cloud * tint[i])) as Rgb;
  }

  /** Everything dissolved that takes colour out of light. */
  private absorbers() {
    const { forms, ammines: held, pH } = this.now, found: Absorber[] = [];
    const show = (bands: Species["bands"] = [], amounts: readonly number[]) => amounts.forEach((amount, i) => {
      if (bands.length) found.push([bands[Math.min(i, bands.length - 1)], amount]);
    });
    for (const name in forms) show(species[name].bands, forms[name]);
    for (const metal in held) found.push([ammines[metal].bands ?? [], held[metal]]);
    for (const [name, { pKa, bands }] of Object.entries(indicators)) {
      const strength = this.strength(name), steps = ladder(pKa, pH), all = steps.reduce((sum, step) => sum + step);
      if (strength) show(bands, steps.map((step) => (strength * step) / all));
    }
    const wrapped = Math.min(this.strength("I2"), this.strength("starch") / STARCH_IODINE.glucose);
    found.push([STARCH_IODINE.bands, wrapped], [SPECIES.I2.bands[0], -wrapped]);
    return found;
  }

  /** Grams of solid in a litre. */
  private load() { return Object.entries(this.now.solids).reduce((sum, [name, strength]) => sum + strength * solids[name].mass, 0); }

  /** Lets reactions run and gas escape, and returns the heat they gave out, in kJ/L. */
  private settle() {
    let heat = 0;
    this.changes++;
    for (const { uses, gives, below, heat: each = 0 } of REACTIONS) {
      const runs = Math.min(...Object.keys(uses).map((name) => this.strength(name) / uses[name]));
      if (!runs || (below && balance(this.dissolved()).pH >= below)) continue;
      for (const name in uses) this.strengths[name] = Math.max(0, this.strength(name) - runs * uses[name]);
      for (const name in gives) this.strengths[name] = this.strength(name) + runs * gives[name];
      heat += runs * each;
    }
    this.now = balance(this.dissolved());
    if (this.now.gas) this.strengths.CO3 -= this.now.gas;
    this.gas += this.now.gas * this.volume * MILLIMOLAR;
    return heat - this.now.gas * ESCAPE;
  }

  /** The strengths that count for the pH, so without the indicators. */
  private dissolved() { return Object.fromEntries(Object.entries(this.strengths).filter(([name]) => name in species)); }
}
