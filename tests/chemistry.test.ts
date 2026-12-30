import assert from "node:assert/strict";
import { test } from "node:test";
import { balance, type Amounts } from "../src/chemistry/balance.ts";
import { AMMINES, BOTTLES, INDICATORS, REACTIONS, REAGENTS, SOLIDS, Solution, SPECIES, type Recipe, type Species } from "../src/chemistry/index.ts";

const near = (got: number, want: number, within: number, what = "") => assert.ok(Math.abs(got - want) <= within, `${what} ${got} is not ${want}`);
const pH = (recipe: Recipe) => new Solution(recipe, 100).pH;
const solid = (solution: Solution, name: string) => solution.solids.find((each) => each.name === name)?.moles ?? 0;

/** Hue on a screen in degrees: 0 is red, 60 yellow, 120 green, 240 blue. */
function hue(light: number[]) {
  const [r, g, b] = light.map((part) => part ** (1 / 2.2));
  return ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360;
}

/** Whether a hue lies between two others, going up from the first. */
function between(got: number, from: number, to: number, what: string) {
  assert.ok((got - from + 360) % 360 <= (to - from + 360) % 360, `${what}: hue ${got.toFixed(0)} is not from ${from} to ${to}`);
}

/** 25 cm³ of a strong acid or base at a pH, with three drops from a bottle. */
function dyed(bottle: keyof typeof BOTTLES, at: number) {
  const acid = 10 ** -at - 10 ** (at - 14);
  return new Solution(acid > 0 ? { HCl: acid } : { NaOH: -acid }, 25).drip(bottle).color(5);
}

test("a strength has to be a number that is not below zero", () => {
  for (const strength of [NaN, -0.1]) assert.throws(() => new Solution({ HCl: strength }, 25), /strength of HCl/);
});

test("a volume straight from an input box counts as a number", () => {
  const typed = "25" as unknown as number, solution = new Solution({ HCl: 0.1 }, typed);
  assert.equal(solution.add(5).volume, 30);
  assert.equal(solution.add(typed).volume, 55);
});

test("pH of common solutions", () => {
  // Textbook values, from the constants alone.
  const known: [Recipe, number, number][] = [
    [{}, 7, 1e-6], [{ HCl: 0.1 }, 1, 0.01], [{ HCl: 1e-8 }, 6.98, 0.01], [{ NaOH: 0.1 }, 13, 0.01], [{ "Ca(OH)2": 0.01 }, 12.3, 0.01],
    [{ CH3COOH: 0.1 }, 2.88, 0.01], [{ CH3COONa: 0.1 }, 8.88, 0.01], [{ NH3: 0.1 }, 11.12, 0.01], [{ NH4Cl: 0.1 }, 5.12, 0.01],
    [{ H2SO4: 0.01 }, 1.84, 0.02], [{ H3PO4: 0.1 }, 1.63, 0.02], [{ NaHCO3: 0.1 }, 8.34, 0.02], [{ Na2CO3: 0.1 }, 11.65, 0.03],
    [{ citricAcid: 0.1 }, 2.08, 0.02], [{ CH3COOH: 0.1, CH3COONa: 0.1 }, 4.756, 0.005], [{ NH3: 0.1, NH4Cl: 0.1 }, 9.245, 0.005],
  ];
  for (const [recipe, want, within] of known) near(pH(recipe), want, within, JSON.stringify(recipe));
});

test("a buffer holds its pH where water does not", () => {
  const buffer = new Solution({ CH3COOH: 0.1, CH3COONa: 0.1 }, 100), water = new Solution({}, 100), acid = new Solution({ HCl: 0.1 }, 10);
  near(buffer.add(acid).pH, 4.756 + Math.log10(9 / 11), 0.005);
  near(water.add(acid).pH, 2.04, 0.01);
});

test("titration curves match the published table", () => {
  // 25.00 mL of 0.100 M acid with 0.100 M NaOH, from OpenStax Chemistry 2e, section 14.7: volume, hydrochloric acid, acetic acid.
  const table = [
    [0, 1, 2.87], [5, 1.18, 4.14], [10, 1.37, 4.57], [15, 1.6, 4.92], [20, 1.95, 5.35], [22, 2.2, 5.61], [24, 2.69, 6.13], [24.5, 3, 6.44],
    [24.9, 3.7, 7.14], [25, 7, 8.72], [25.1, 10.3, 10.3], [25.5, 11, 11], [26, 11.29, 11.29], [28, 11.75, 11.75], [30, 11.96, 11.96],
    [35, 12.22, 12.22], [40, 12.36, 12.36], [45, 12.46, 12.46], [50, 12.52, 12.52],
  ];
  const strong = new Solution({ HCl: 0.1 }, 25), weak = new Solution({ CH3COOH: 0.1 }, 25), base = new Solution({ NaOH: 0.1 }, 100);
  let given = 0;
  for (const [volume, withStrong, withWeak] of table) {
    near(strong.add(base.take(volume - given)).pH, withStrong, 0.02, `HCl at ${volume}`);
    near(weak.add(base.clone().take(volume - given)).pH, withWeak, 0.03, `CH3COOH at ${volume}`);
    given = volume;
  }
});

test("whole titration curves match the exact answer", () => {
  // The volume of base that brings an acid to a pH has a closed form, which the solver never uses.
  for (const [acid, name] of [["HCl", "Cl"], ["CH3COOH", "acetate"], ["H3PO4", "PO4"], ["citricAcid", "citrate"]] as const) {
    const { pKa = [], charge }: Species = SPECIES[name];
    for (let at = 1.7; at < 12.6; at += 0.1) {
      let step = 1, all = 1, lost = 0;
      pKa.forEach((pK, i) => { all += step *= 10 ** (at - pK); lost += step * (i + 1); });
      const h = 10 ** -at, oh = 10 ** (at - 14), volume = (25 * (0.1 * (lost / all - charge) - h + oh)) / (0.1 + h - oh);
      if (volume > 0) near(new Solution({ [acid]: 0.1 }, 25).add(new Solution({ NaOH: 0.1 }, volume)).pH, at, 1e-6, acid);
    }
  }
});

test("phosphoric acid shows two steps", () => {
  const after = (cm3: number) => new Solution({ H3PO4: 0.1 }, 25).add(new Solution({ NaOH: 0.1 }, cm3)).pH;
  const steepness = (cm3: number) => after(cm3 + 0.1) - after(cm3 - 0.1);
  near(after(25), 4.7, 0.05);
  near(after(37.5), 7.2, 0.01);
  near(after(50), 9.7, 0.1);
  assert.ok(steepness(25) > 10 * steepness(12.5) && steepness(50) > 10 * steepness(37.5));
  assert.ok(steepness(75) < 3 * steepness(62.5), "the third step hides in the water");
});

test("mixing keeps all matter, in any order", () => {
  const recipes: Recipe[] = [{ CuSO4: 0.1 }, { NaOH: 0.15 }, { NH3: 0.4 }, { H3PO4: 0.05 }, { AgNO3: 0.02, NaCl: 0.03 }];
  const parts = recipes.map((recipe, i) => new Solution(recipe, 10 + 7 * i));
  const mix = (order: number[]) => order.reduce((all, i) => all.add(parts[i]), new Solution());
  const one = mix([0, 1, 2, 3, 4]), other = mix([4, 2, 0, 3, 1]);
  near(one.pH, other.pH, 1e-9);
  near(one.volume, 120, 1e-9);
  for (const name in SPECIES) near(one.moles(name), parts.reduce((sum, part) => sum + part.moles(name), 0), 1e-12, name);
  near(solid(one, "AgCl"), solid(other, "AgCl"), 1e-12);
  const taken = one.take(50);
  near(one.moles("Cu") + taken.moles("Cu"), parts[0].moles("Cu"), 1e-15);
  near(taken.pH, one.pH, 0);
  assert.equal(one.take(1000).volume, 70);
  assert.equal(one.volume, 0);
});

test("nothing poured in changes nothing", () => {
  const acid = new Solution({ HCl: 0.1 }, 25);
  assert.equal(acid.add(0).add(new Solution({ NaOH: 1 }, 0)).pH, pH({ HCl: 0.1 }));
  assert.equal(new Solution().add(acid).pH, acid.pH);
  assert.equal(new Solution().add(new Solution()).temperature, 25);
  assert.throws(() => new Solution({ unobtainium: 1 }), /unobtainium/);
});

test("every reaction in the table balances", () => {
  const charge = (side: Readonly<Record<string, number>>) => Object.entries(side).reduce((sum, [name, count]) => sum + count * (SPECIES as Record<string, Species>)[name].charge, 0);
  // Protons are left to the charge balance: permanganate uses eight, iodine none.
  assert.deepEqual(REACTIONS.map(({ uses, gives }) => charge(gives) - charge(uses)), [8, 0]);
});

test("every table points at rows that exist", () => {
  for (const parts of Object.values(REAGENTS)) for (const part in parts) assert.ok(part in SPECIES, part);
  for (const { cation, anion } of Object.values(SOLIDS)) assert.ok(cation in SPECIES && (anion === "OH" || anion in SPECIES), cation + anion);
  for (const bottle in BOTTLES) assert.ok(new Solution(BOTTLES[bottle as keyof typeof BOTTLES], 1).pH);
});

test("water stays clear", () => {
  for (const part of new Solution({ NaCl: 1, HCl: 0.1 }, 100).color(20)) near(part, 1, 0.005);
});

test("indicators show their two colours, and change inside their range", () => {
  const colors: [keyof typeof INDICATORS, [number, number] | null, [number, number]][] = [
    ["phenolphthalein", null, [290, 330]], ["methylOrange", [340, 10], [25, 50]], ["methylRed", [325, 10], [40, 70]],
    ["bromothymolBlue", [40, 70], [180, 230]], ["thymolBlue", [40, 70], [200, 240]], ["litmus", [330, 10], [225, 255]],
  ];
  for (const [name, acid, base] of colors) {
    const [start, end] = INDICATORS[name].range, low = dyed(name, start - 1.5), high = dyed(name, end + 1.5);
    if (acid) between(hue(low), ...acid, `${name} in acid`);
    else assert.ok(Math.min(...low) > 0.98, `${name} is clear in acid`);
    between(hue(high), ...base, `${name} in base`);
    const apart = (a: number[], b: number[]) => Math.hypot(...a.map((part, i) => part - b[i]));
    const from = dyed(name, start), to = dyed(name, end);
    assert.ok(apart(from, low) < apart(from, high) / 2, `${name} has barely changed at pH ${start}`);
    assert.ok(apart(to, high) < apart(to, low) / 2, `${name} is nearly done at pH ${end}`);
  }
});

test("universal indicator runs from red to violet", () => {
  const hues = [1, 5, 6, 7, 8, 9, 10].map((at) => hue(dyed("universal", at)));
  [[345, 20], [20, 45], [45, 70], [100, 160], [165, 190], [195, 220], [250, 290]].forEach(([from, to], i) => between(hues[i], from, to, `step ${i}`));
});

test("colour deepens with strength and with depth alike", () => {
  const seen = (strength: number, cm: number) => new Solution({ CuSO4: strength }, 100).color(cm);
  const bright = ([r, g, b]: number[]) => r + g + b;
  assert.ok(bright(seen(0.1, 1)) > bright(seen(0.1, 5)) && bright(seen(0.1, 5)) > bright(seen(0.5, 5)));
  // Permanganate has one form, so twice the strength is the same as twice the depth.
  const strong = new Solution({ KMnO4: 2e-4 }, 100).color(3);
  new Solution({ KMnO4: 1e-4 }, 100).color(6).forEach((part, i) => near(part, strong[i], 1e-9));
  between(hue(seen(0.5, 5)), 190, 225, "copper sulfate");
  between(hue(new Solution({ KMnO4: 1e-3 }, 100).color(3)), 300, 340, "permanganate");
});

test("copper sulfate and sodium hydroxide make a blue solid, which ammonia dissolves to deep blue", () => {
  const copper = new Solution({ CuSO4: 0.1 }, 50).add(new Solution({ NaOH: 0.2 }, 50));
  near(solid(copper, "Cu(OH)2"), 0.005, 1e-5);
  assert.ok(copper.cloudiness(5) > 0.99);
  between(hue(copper.color(5)), 190, 220, "copper hydroxide");
  copper.add(new Solution({ NH3: 5, NH4Cl: 1 }, 50));
  assert.equal(copper.solids.length, 0);
  between(hue(copper.color(1)), 215, 270, "copper with ammonia");
});

test("copper sits in balance with its hydroxide forms and with ammonia", () => {
  const { pKa: [first], pKpair, charge } = SPECIES.Cu, { count, logK } = AMMINES.Cu;
  const mixtures: Amounts[] = [{ Cu: 0.1, SO4: 0.1 }, { Cu: 0.05, SO4: 0.05, NH4: 0.6, Cl: 0.1 }];
  for (const total of mixtures) {
    const { pH, forms, ammines: { Cu: held = 0 } } = balance(total), [plain, joined] = forms.Cu;
    near(joined / (plain * 10 ** (pH - first) + 2 * plain ** 2 * 10 ** (2 * pH - pKpair)), 1, 1e-9);
    if (held) near(Math.log10(held / (plain * forms.NH4[1] ** count)), logK, 1e-6);
    near((forms.NH4 ? forms.NH4[0] + forms.NH4[1] : 0) + held * count, total.NH4 ?? 0, 1e-9);
    const charges = Object.entries(forms).flatMap(([name, amounts]) => amounts.map((amount, lost) => amount * ((SPECIES as Record<string, Species>)[name].charge - lost)));
    near(charges.reduce((sum, each) => sum + each, held * charge + 10 ** -pH - 10 ** (pH - 14)), 0, 1e-11);
  }
});

test("silver chloride falls out down to its solubility, and dissolves in ammonia", () => {
  const silver = new Solution({ AgNO3: 0.02 }, 50).add(new Solution({ NaCl: 0.02 }, 50));
  near(silver.moles("Ag") - solid(silver, "AgCl"), Math.sqrt(10 ** -9.75) * 0.1, 1e-9);
  near(silver.solids[0].grams, 0.143, 0.001);
  assert.ok(Math.min(...silver.color(5)) > 0.85, "white");
  assert.equal(silver.add(new Solution({ NH3: 2 }, 50)).solids.length, 0);
});

test("limewater turns milky with carbon dioxide, and clears with more", () => {
  const lime = new Solution({ "Ca(OH)2": 0.01 }, 20), soda = new Solution({ CO2: 0.034 }, 1000);
  lime.add(soda.take(5));
  assert.ok(lime.cloudiness(2) > 0.9);
  assert.equal(lime.add(soda.take(60)).cloudiness(2), 0);
});

test("carbonate gives off gas past half way, and the rest stays dissolved", () => {
  const soda = new Solution({ Na2CO3: 1 }, 20), acid = new Solution({ HCl: 1 }, 100);
  assert.equal(soda.add(acid.take(20)).gas, 0);
  const carbon = soda.moles("CO3");
  soda.add(acid.take(20));
  // One mole of gas fills 24465 cm³ at 25 °C, and one atmosphere keeps 0.0344 mol/L in the water.
  near(soda.gas, (carbon - 0.0344 * 0.06) * 24465, 2);
  near(soda.gas / 24465 + soda.moles("CO3"), carbon, 1e-12);
  assert.ok(soda.heat > 0);
});

test("strong acid and base warm each other by 6.7 degrees", () => {
  const acid = new Solution({ HCl: 1 }, 25), warm = acid.clone().add(new Solution({ NaOH: 1 }, 25));
  near(warm.temperature - 25, 6.7, 0.05);
  near(warm.heat, 1395, 5);
  near(acid.add(new Solution({}, 25, 75)).temperature, 50, 0.1);
});

test("permanganate loses its colour until the iron is used up, in acid", () => {
  const iron = new Solution({ FeSO4: 0.1, H2SO4: 1 }, 25), purple = new Solution({ KMnO4: 0.02 }, 50);
  iron.add(purple.take(24.9));
  assert.ok(iron.strength("MnO4") < 1e-15);
  near(iron.moles("Fe3"), 0.00249, 1e-9);
  iron.add(purple.take(0.2));
  between(hue(iron.color(5)), 290, 340, "one drop too many");
  const plain = new Solution({ FeSO4: 0.1 }, 25).add(new Solution({ KMnO4: 0.02 }, 5));
  assert.equal(plain.moles("Fe3"), 0);
});

test("starch turns iodine blue black until thiosulfate has used it up", () => {
  const iodine = new Solution({ I2: 0.005, KI: 0.1 }, 20), thio = new Solution({ Na2S2O3: 0.01 }, 50);
  between(hue(iodine.color(2)), 25, 55, "iodine");
  iodine.drip("starch", 20);
  assert.ok(Math.max(...iodine.color(5)) < 0.05, "dark");
  iodine.add(thio.take(19.9));
  assert.ok(Math.min(...iodine.color(5)) < 0.5);
  for (const part of iodine.add(thio.take(0.2)).color(5)) near(part, 1, 0.01);
});
