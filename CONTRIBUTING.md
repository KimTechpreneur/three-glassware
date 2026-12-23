# Contributing

Thank you for looking in here. Small pull requests are welcome, and so is your first one.

## Set up

```
git clone https://github.com/KimTechpreneur/three-glassware
cd three-glassware
npm install
npm run dev
```

The demo opens in your browser and reloads when you save. Before you send a pull request, run:

```
npm run typecheck
npm test
```

## A good first task: add an item

Most of a new item is a list of points, so you need no shader and no physics. Read [Your own glassware](docs/your-own-glassware.md) first. It explains the two outlines.

**1. Choose a real piece of glass.** Look at the [open item requests](https://github.com/KimTechpreneur/three-glassware/labels/new%20item) or suggest one.

**2. Get its sizes.** Measure one with a ruler, or read the drawing in a supplier's catalogue. You need the height, the outer width at each bend and the volume it is marked to. Do not trace or copy another 3D model.

**3. Write the outlines** in a new file in `src/`, such as `src/specimen-jar.ts`:

```ts
import { OpenItem, remembered } from "./item.ts";
import { blown } from "./outline.ts";
import { Print } from "./print.ts";

/** Width, height and glass in metres, measured on a jar from a school. */
const SIZES = { 60: [0.043, 0.062, 0.0015] } as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [width, height, thick] = SIZES[size], radius = width / 2;
  const shape = blown(
    [[0, thick], [radius - thick, thick, 0.002], [radius - thick, height, 0.0007]],
    [[0, 0], [radius, 0, 0.0035], [radius, height, 0.0007]],
  );
  return { ...shape, print: new Print(shape).text(`${size} mL`, height * 0.4, width * 0.12).shape() };
});

/** A 60 mL specimen jar. */
export class SpecimenJar extends OpenItem {
  constructor(size: keyof typeof SIZES = 60) { super(size, design(size)); }
}
```

`blown` takes two lines, both from the bottom up: the inner side of the glass and the outer side. Each corner is `[radius, height]`, and a third number rounds it. `remembered` lets equal jars share their shape.

More sizes are more rows in `SIZES`. For a stopper look at `src/reagent-bottle.ts`, for a lip at `src/beaker.ts`, and for a scale at `src/measuring-cylinder.ts`.

**4. Export it** from `src/index.ts`.

**5. Test it.** Add it to the list of items in `tests/glassware.test.ts` and to the list in `tests/rendering.test.ts`. The tests then check that it holds what it is sold as and that no liquid shows outside the glass.

**6. Look at it.** Add it to the demo, fill it, tip it, and look from above and from the side. Then take a picture for your pull request.

An item is ready when:

- its sizes come from a real one, and you say which
- it holds at least the volume printed on it
- it stands on height 0
- it looks clean empty, half full and tipped

## How we write code

- Small and readable. No option that nobody asked for.
- A comment says why, never what, in one or two lines.
- Logic has a test. See the test fail before you make it pass.
- Commit messages are short and plain, such as "Add specimen jar".
- Every code sample in `README.md` and `docs/` is compiled by `npm test`, so a sample cannot go stale without telling us.

## Found a bug?

[Open an issue](https://github.com/KimTechpreneur/three-glassware/issues/new/choose) with a few lines of code that show it. A picture helps a lot, because "the liquid looks odd" can mean many things.

## Not sure?

Ask in an issue before you write a lot of code. It saves your evening.
