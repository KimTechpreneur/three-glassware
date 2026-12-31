# Your own glassware

A round vessel is a shape turned round its middle, like clay on a wheel. So you describe half of its cross section and `OpenVessel` turns it into glass that fills, tips and pours.

You give two outlines. `inside` is the space for the liquid. `wall` is the glass round it.

![The two outlines of a small tube, with their points numbered](outline.svg)

## A small tube

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

Each point is `[radius, height]` in metres. A radius of 0.01 is 10 mm.

```ts
import { OpenVessel, type Profile } from "three-glassware";
import { scene } from "./scene.ts";

const inside: Profile = [[0, 0.002], [0.01, 0.002], [0.01, 0.1]];
const wall: Profile = [[0, 0], [0.012, 0], [0.012, 0.1], [0.01, 0.1], [0.01, 0.002], [0, 0.002]];

const tube = new OpenVessel(inside, wall);
tube.volume = 15;
tube.color.set("crimson");
scene.add(tube);
```

**`inside`** goes from the middle of the floor, out to the side and up to the brim. The heights must never go down.

**`wall`** goes all the way round the glass. Start at the middle of the base, go out and up the outside, over the rim, and come back down the inside to the middle.

Put the base at height 0 and the vessel stands on your bench.

Where the inside is narrower than 40 mm, the surface curves up at the glass, as water does. `level` is its lowest point.

## A curved one

Points are plain numbers, so you can calculate them. This potion bottle has a round belly.

```ts
/** Part of a circle, from the base of the bottle to its neck. */
const belly = (radius: number) =>
  Array.from({ length: 17 }, (_, i): Profile[number] => {
    const angle = 0.4 + i * 0.15;
    return [radius * Math.sin(angle), 0.0276 - radius * Math.cos(angle)];
  });

const space: Profile = [[0, 0.0014], ...belly(0.0285), [0.0095, 0.085]];
const glass: Profile = [
  [0, 0], ...belly(0.03), [0.0112, 0.06], [0.0112, 0.083], [0.0145, 0.086], [0.0145, 0.088], [0.0097, 0.088],
  ...[...space].reverse(),
];

const potion = new OpenVessel(space, glass);
potion.position.x = 0.07;
potion.volume = 60;
potion.color.set("rebeccapurple");
scene.add(potion);
```

Use more points where the shape bends and two where it is straight.

## Add a pouring lip

Without a lip, liquid runs over the lowest part of the rim. That is right for a flask. For a jug, add a third argument:

```ts
const jug = new OpenVessel(inside, wall, { length: 0.006, depth: 0.012, halfWidth: 0.5 });
jug.position.x = -0.06;
scene.add(jug);
```

`length` is how far the lip sticks out. `depth` is how far below the rim it starts. `halfWidth` is half of its width, as an angle in radians. The lip points along the negative x axis, so a positive `rotation.z` tips the jug towards it.

## Check the size

```ts
console.log(tube.capacity);
```

This tube holds 30.8 mL. If a flask should hold 250 mL and yours says 31, a radius is probably a diameter somewhere. It happens to everyone.

## Things that go wrong

| You see | Look at |
|---|---|
| Liquid outside the glass | `inside` is wider than the inner part of `wall` |
| Glass that is dark or inside out | `wall` runs the wrong way. Start at the base and go up the outside |
| Sharp edges where you want soft ones | Add two or three points round the corner |
| A huge vessel | Points are in metres, not millimetres |

## Share it

If your shape is real lab glassware, other people need it too. [CONTRIBUTING.md](../CONTRIBUTING.md) shows how to add it to the kit.
