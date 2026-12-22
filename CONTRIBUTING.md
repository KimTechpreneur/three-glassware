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
import { OpenVessel, type Profile } from "three-glassware";

const INSIDE: Profile = [[0, 0.002], [0.0195, 0.002], [0.0195, 0.06]];
const WALL: Profile = [
  [0, 0], [0.0205, 0], [0.0215, 0.001], [0.0215, 0.0585], [0.0225, 0.061], [0.0205, 0.0615],
  [0.0197, 0.06], [0.0197, 0.0025], [0.019, 0.002], [0, 0.002],
];

/** A 60 mL specimen jar. */
export class SpecimenJar extends OpenVessel {
  constructor() {
    super(INSIDE, WALL);
  }
}
```

Inside `src/`, import from `./open-vessel.ts` and `./volume.ts`, as the other items do.

**4. Export it** from `src/index.ts`.

**5. Test the volume.** Add a line to `tests/vessel.test.ts` that checks `capacity`. It should be a little more than the volume on the mark. If it is far away, one of the points is wrong.

**6. Look at it.** Add it to the demo, fill it, tip it, and look from above and from the side. Then take a picture for your pull request.

An item is ready when:

- its sizes come from a real one, and you say which
- its capacity is right for its marks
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
