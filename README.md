# three-glassware

Lab glassware for Three.js that knows how much it holds.

![A tipped beaker pours blue liquid into a conical flask](docs/demo.png)

Set a volume in mL and the liquid finds its height in the glass. Tip a beaker and it pours when the liquid reaches the rim. Open a burette tap a little and it drips, 0.05 mL at a time. 1 mL is the same as 1 cm³.

## Install

```
npm install three-glassware three
```

It needs Three.js 0.160 or newer and its `WebGLRenderer`.

## Pour something

```ts
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour, studio } from "three-glassware";

// Glass needs something to reflect.
scene.environment = studio(renderer);

const flask = new ConicalFlask();
const beaker = new Beaker();
beaker.volume = 150;
beaker.color.set("royalblue");
beaker.tip(1, new Vector3(0, 0.18, 0));

const pour = new Pour(beaker, flask);
scene.add(flask, beaker, pour);

// Every frame, with the seconds since the last one:
pour.update(seconds);
```

No scene yet? [Getting started](docs/getting-started.md) has a whole page to copy.

## Items

| Class | Marked to | Controls |
|---|---|---|
| `Beaker` | 200 mL | `tip` it over its lip |
| `ConicalFlask`, also called Erlenmeyer flask | 150 mL | `tip` it |
| `Burette`, also spelled buret | 50 mL | `reading` on the scale, `open` from 0 to 1 |
| `Pipette`, also spelled pipet | 25 mL | `open` from 0 to 1 |
| `OpenVessel` | your shape | `tip` it |

Every item is a Three.js `Group`, so you place, turn and scale it like any other object. It also has:

| | |
|---|---|
| `volume` | What it holds, in mL |
| `capacity` | The most it can hold |
| `color` | The colour of the liquid |
| `level` | World height of the surface |
| `outlet`, `outflow` | Where liquid leaves, and how fast in mL per second |
| `receive(volume, color)` | Adds liquid and mixes the colours by volume |
| `dispose()` | Frees its graphics memory |

## Guides

- [Getting started](docs/getting-started.md)
- [Pouring and dripping](docs/pouring.md)
- [Your own glassware](docs/your-own-glassware.md)
- [How glass and liquid look](docs/look.md)
- [React Three Fiber](docs/react.md)
- [Phones](docs/phones.md)
- [Build a titration](docs/titration.md)

## Good to know

- `WebGPURenderer` is not supported.
- Liquid moves from vessel to vessel. It does not splash over a table or run down the outside of the glass.
- It is made for teaching and for games. Do not measure a real experiment with it.

## Contribute

A new piece of glassware is a good first pull request, because most of it is a list of points. [CONTRIBUTING.md](CONTRIBUTING.md) goes through it.

## License

[MIT](LICENSE)
