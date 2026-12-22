# Chemistry

A `Solution` is water with things dissolved in it. Mix two of them, and the pH, colour, solids, gas and heat follow from the numbers. No reaction is scripted.

**This is a model for teaching with pictures. It is not a source for real laboratory work: never use it to choose amounts, strengths or safety measures.**

## Use it

```ts
import { Solution } from "three-glassware";

const acid = new Solution({ HCl: 0.1 }, 25).drip("phenolphthalein");
const base = new Solution({ NaOH: 0.1 }, 50);

acid.add(base.take(24)); // still clear
acid.pH; // 2.69
acid.add(base.take(1.1)); // pink
acid.color(5); // linear red, green and blue through 5 cm of it
```

Strengths are in mol/L and volumes in mL (1 mL is the same as 1 cm³). It needs no 3D scene, so it also runs in tests and on a server.

| You read | You get |
|---|---|
| `pH`, `temperature`, `volume` | The state now |
| `solids` | What has fallen out: name, moles, grams and colour |
| `gas` | Carbon dioxide given off so far, in cm³ |
| `heat` | Heat given out so far, in joules |
| `color(cm)`, `cloudiness(cm)` | What the eye sees through that much of it |
| `strength(name)`, `moles(name)` | How much there is of a row of `SPECIES` or `INDICATORS` |

Things to try: copper sulfate with sodium hydroxide, then ammonia. Limewater (`Ca(OH)2`, below 0.02 mol/L) with carbonated water (`CO2`), a little and then a lot. Iron(II) sulfate in sulfuric acid with permanganate. Iodine with starch, then thiosulfate.

## Add your own

Everything comes from the tables in `data.ts`. Add a row and use it.

```ts
import { REAGENTS, Solution, SPECIES } from "three-glassware";

Object.assign(SPECIES, { lactate: { charge: 0, pKa: [3.86] } });
Object.assign(REAGENTS, { lacticAcid: { lactate: 1 } });
new Solution({ lacticAcid: 0.1 }, 50).pH; // 2.44
```

## How it works

1. A solution keeps the total amount of each ion or acid family. Mixing adds the amounts, so nothing is lost and the order does not matter.
2. The pH is the one place where all charges cancel. The net charge only falls as the pH rises, so the search always finds it. The same step works out weak acids, buffers, solids, copper and silver held by ammonia, and how much carbon dioxide must leave.
3. Colour is the light left after each dissolved thing has absorbed its share, at 31 wavelengths, as the eye sees it in daylight. So strength and depth both deepen a colour, and two dyes mix as they do in glass.

## What it leaves out

- Ions do not feel each other (activity). In strong or salty solutions a real pH meter reads up to a few tenths away. An equal phosphate buffer reads 7.2 here and about 6.9 in a real laboratory.
- Everything happens at once and is perfectly stirred. There is no speed of reaction, no pink swirl that fades and no slow settling.
- The constants stay those of 25 °C, even when the solution warms.
- Volumes add up exactly. Diluting and dissolving give no heat, and none escapes to the air.
- Only what is in the tables happens. Among what is missing: silver oxide and silver carbonate, solid calcium hydroxide, calcium phosphate, copper with iodide or carbonate, permanganate with anything but iron(II) in acid, chloride colouring iron(III), and carbon dioxide from the air.
- Where two solids compete for one ion, the less soluble one takes its fill first.
- Indicators do not shift the pH. The slow fading of phenolphthalein in strong base is left out.
- Iodine always counts as triiodide, as in iodine solution made with potassium iodide.

## Sources

All at 25 °C. Links were read in December 2026.

| What | Values | Source |
|---|---|---|
| Acids and ammonia: pKa and heat | sulfate, carbonate, phosphate, acetate, citrate, NH₄⁺ | Goldberg, Kishore and Lennen, *J. Phys. Chem. Ref. Data* 31, 231 (2002), [NIST copy](https://srd.nist.gov/jpcrdreprint/1.1416902.pdf) |
| Water: 14.00 and 55.8 kJ/mol | | the same tables |
| Copper(II) losing protons: 7.95, pairs 10.43 | | Powell and others, *Pure Appl. Chem.* 79, 895 (2007), in the [COST tables](https://equilibriumdata.github.io/docs/COST/Cu.pdf) |
| Iron(II) 9.43, iron(III) 2.19 and 5.67 together, pairs 2.91 | | Baes and Mesmer (1976), Lemire and others (2013), Brown and Ekberg (2016), in the [COST tables](https://equilibriumdata.github.io/docs/COST/Fe.pdf) |
| Solubility of silver, barium and calcium salts, iron(II) hydroxide | AgCl 1.77 × 10⁻¹⁰, AgBr 5.35 × 10⁻¹³, AgI 8.52 × 10⁻¹⁷, BaSO₄ 1.08 × 10⁻¹⁰, BaCO₃ 2.58 × 10⁻⁹, CaCO₃ 3.36 × 10⁻⁹, Fe(OH)₂ 4.87 × 10⁻¹⁷ | [Introductory Chemistry, appendix](https://opentextbc.ca/introductorychemistry/) |
| Solubility of fresh hydroxides | Cu(OH)₂ 1.6 × 10⁻¹⁹, Fe(OH)₃ 6.3 × 10⁻³⁸ | [University of Massachusetts table](https://owl.oit.umass.edu/departments/Chemistry/appendix/ksp.html) |
| Copper and silver with ammonia: 1.7 × 10¹³ and 1.7 × 10⁷ | | OpenStax *Chemistry 2e*, appendix K |
| Carbon dioxide: 0.0344 mol/L at one atmosphere, 19.1 kJ/mol | | Burkholder and others (2019), in [Sander's compilation](https://henrys-law.org/henry/casrn/124-38-9) |
| Heat of solids, ammonia complexes and permanganate | worked out from heats of formation | OpenStax *Chemistry 2e*, appendix G, and [NIST JANAF](https://janaf.nist.gov/tables/Cu-014.html) for Cu(OH)₂ |
| Indicator pKa | methyl orange 3.46, methyl red 5.00, bromothymol blue 7.10 | Patterson, *J. Chem. Educ.* 76, 395 (1999) |
| Phenolphthalein 9.05 and 9.50 | | Tamura and others, *Anal. Sci.* 12, 927 (1996) |
| Indicator ranges, thymol blue 8.9 | | Kahlert and others, *ChemTexts* 2, 7 (2016) |
| Indicator peaks and strengths | worked out from the makers' absorbance limits | Merck 101322, 106076, 107233, 108176 and HiMedia MB196 |
| Triiodide in visible light | 2484 at 430 nm to 556 at 476 nm | [PMC11603272](https://pmc.ncbi.nlm.nih.gov/articles/PMC11603272/) |
| Eye and daylight | CIE 1931 observer, D65 | [ICC registry](https://registry.color.org/colorimetry-data/) |
| Titration table in the tests | | [OpenStax *Chemistry 2e*, section 14.7](https://openstax.org/books/chemistry-2e/pages/14-7-acid-base-titrations) |

Less certain, so take these as fair estimates:

- The spread of every absorption band and the smaller side bands, the colours of the solids and how fast they hide what is behind them are set by eye against known colours.
- Litmus is a natural mix of dyes. Its bands and its middle point of 6.5 are set to match its known red, blue and range of 4.5 to 8.3.
- Permanganate (2400 at 527 nm), the copper ion (11.3 at 800 nm), copper with ammonia (55 at 600 nm) and starch with iodine (39000 at 590 nm) are published with some spread. The figures here are in the middle of it.
- The first pKa of thymol blue is given as 1.5 to 1.7 and is 1.65 here.
- The universal indicator follows the Yamada recipe as other pages repeat it. The original was not found.
- The heat of copper with ammonia rests on one older table. Iodine with thiosulfate and the hydrolysis of metal ions give no heat here.
- Published solubility products differ a lot between tables, by ten times for some. For copper hydroxide it shows: with a smaller value, a strong copper sulfate solution would turn cloudy by itself.
