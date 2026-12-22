import { AMMINES, SOLIDS, SPECIES, type Ammine, type Solid, type Species } from "./data.ts";

/** Amounts by name, in mol/L. */
export type Amounts = Readonly<Record<string, number>>;

const PKW = 14;
/** Heat that water takes in when it splits, in kJ/mol. */
const SPLITTING = 55.8;
/** Most carbon dioxide that water holds under one atmosphere of it, in mol/L. Beyond this it bubbles out. */
const FIZZ = 0.0344;
/** Heat that carbon dioxide takes along when it leaves water, in kJ/mol. */
export const ESCAPE = 19.1;

/** Where everything ends up, per litre. */
export interface Balance {
  readonly pH: number;
  /** What stays dissolved, in each of its forms, most protonated first. */
  readonly forms: Readonly<Record<string, readonly number[]>>;
  /** Metal that ammonia holds. */
  readonly ammines: Amounts;
  readonly solids: Amounts;
  /** Carbon dioxide that leaves. */
  readonly gas: number;
  /** Heat content of what stays, in kJ, counted from the most protonated forms. */
  readonly heat: number;
}

/** What is in the water, and the rows of the tables that apply to it. */
interface Mixture { total: Amounts; solids: [string, Solid][]; ammines: [string, Ammine][] }

const species: Record<string, Species> = SPECIES;
const sum = (values: readonly number[] = []) => values.reduce((all, value) => all + value, 0);

/** Amount of each form for every mole of the most protonated one. */
export function ladder(pKa: readonly number[] = [], pH: number) {
  const steps = [1];
  for (const pK of pKa) steps.push(steps[steps.length - 1] * 10 ** (pH - pK));
  return steps;
}

/** How much solid two ions make, when `product` stays dissolved and at most `cap` of the anion can. */
function meet(cation: number, anion: number, product: number, cap: number) {
  const made = (cation + anion - Math.hypot(cation - anion, 2 * Math.sqrt(product))) / 2;
  return anion - made > cap ? cation - product / cap : made;
}

/** Everything shared out at a trial pH and amount of free ammonia. */
class Trial implements Balance {
  readonly pH: number;
  readonly forms: Record<string, number[]> = {};
  readonly ammines: Record<string, number> = {};
  readonly solids: Record<string, number> = {};
  gas = 0;
  heat: number;
  /** Net charge. Zero at the true pH. */
  charge: number;
  /** Ammonia that metals hold. */
  bound = 0;
  private readonly hydroxide: number;
  private readonly left: Record<string, number>;
  /** Dissolved amount for every mole of the first form. */
  private readonly whole: Record<string, number> = {};

  constructor({ total, solids, ammines }: Mixture, pH: number, ammonia: number) {
    this.pH = pH;
    this.hydroxide = 10 ** (pH - PKW);
    this.heat = this.hydroxide * SPLITTING;
    this.charge = 10 ** -pH - this.hydroxide;
    this.left = { ...total };
    for (const name in total) this.whole[name] = sum((this.forms[name] = ladder(species[name].pKa, pH)));
    const held = ammines.map(([metal, { count, logK }]) => {
      const share = 10 ** logK * ammonia ** count;
      this.whole[metal] += share;
      return share;
    });
    for (const [name, solid] of solids) this.precipitate(name, solid);
    this.bubble();
    ammines.forEach(([metal, ammine], i) => this.wrap(metal, ammine, held[i]));
    for (const name in total) this.dissolve(name);
  }

  private precipitate(name: string, { cation, anion, ratio, pKsp, heat }: Solid) {
    const { left, whole, forms, hydroxide } = this, product = 10 ** -pKsp;
    let made: number;
    if (anion === "OH") {
      const plain = product / hydroxide ** ratio;
      made = left[cation] - plain * whole[cation] - this.pairs(cation, plain);
    } else {
      const { [anion]: steps } = forms;
      made = meet(left[cation], left[anion], (product * whole[cation] * whole[anion]) / steps[steps.length - 1], anion === "CO3" ? this.brim() : Infinity);
    }
    if (!(made > 0)) return;
    this.solids[name] = made;
    left[cation] -= made;
    if (anion !== "OH") left[anion] -= made;
    this.heat += made * ((anion === "OH" ? ratio * SPLITTING : sum(species[anion].heat)) - heat);
  }

  /** Most carbonate that stays dissolved, in all its forms. */
  private brim() { return FIZZ * this.whole.CO3; }

  private bubble() {
    if (!(this.left.CO3 > this.brim())) return;
    this.gas = this.left.CO3 - this.brim();
    this.left.CO3 = this.brim();
  }

  private wrap(metal: string, { count, heat }: Ammine, held: number) {
    const amount = this.plain(metal) * held;
    this.ammines[metal] = amount;
    this.bound += amount * count;
    this.left.NH4 -= amount * count;
    this.charge += amount * species[metal].charge;
    this.heat += amount * (count * sum(species.NH4.heat) - heat);
  }

  private dissolve(name: string) {
    const { charge, heat = [] } = species[name], plain = this.plain(name);
    let warmth = 0;
    this.forms[name] = this.forms[name].map((step, lost) => {
      const amount = plain * step + (lost === 1 ? this.pairs(name, plain) : 0);
      if (lost) warmth += heat[lost - 1] ?? 0;
      this.charge += amount * (charge - lost);
      this.heat += amount * warmth;
      return amount;
    });
  }

  /** What is joined in pairs, when there is this much of the first form. */
  private pairs(name: string, plain: number) {
    const { pKpair } = species[name];
    return pKpair ? 2 * 10 ** (2 * this.pH - pKpair) * plain ** 2 : 0;
  }

  /** Amount of the first form. */
  private plain(name: string) {
    const left = this.left[name], whole = this.whole[name];
    return (2 * left) / (whole + Math.sqrt(whole ** 2 + 4 * left * this.pairs(name, 1)));
  }
}

/** Finds where a falling function crosses zero, by false position with the Illinois rule, which always keeps the crossing in between. */
function crossing(low: number, high: number, height: (at: number) => number) {
  const close = (high - low) * 1e-13;
  let above = height(low), below = height(high), at = low, last = high, side = 0;
  if (above <= 0) return low;
  if (below >= 0) return high;
  while (Math.abs(at - last) > close) {
    last = at;
    at = (low * below - high * above) / (below - above);
    const value = height(at);
    if (value > 0) {
      [low, above] = [at, value];
      if (side > 0) below /= 2;
    } else {
      [high, below] = [at, value];
      if (side < 0) above /= 2;
    }
    side = value;
  }
  return at;
}

/**
 * Finds the pH at which all charges cancel, with every solid, gas and complex in balance.
 * The net charge only falls as the pH rises, so there is one answer and it cannot miss it.
 */
export function balance(total: Amounts): Balance {
  const mixture: Mixture = {
    total,
    solids: Object.entries<Solid>(SOLIDS).filter(([, { cation, anion }]) => total[cation] && (anion === "OH" || total[anion])),
    ammines: Object.entries<Ammine>(AMMINES).filter(([metal]) => total[metal] && total.NH4),
  };
  /** Where a metal holds ammonia, this first finds how much of the ammonia stays free. */
  const at = (pH: number) => {
    if (!mixture.ammines.length) return new Trial(mixture, pH, 0);
    const [acid, base] = ladder(species.NH4.pKa, pH), free = base / (acid + base);
    return new Trial(mixture, pH, crossing(0, total.NH4 * free, (ammonia) => total.NH4 - ammonia / free - new Trial(mixture, pH, ammonia).bound));
  };
  // The arcsinh makes a steep curve nearly straight, so this takes few steps.
  return at(crossing(-2, 16, (pH) => Math.asinh(at(pH).charge * 1e7)));
}
