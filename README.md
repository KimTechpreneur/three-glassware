# three-glassware

Lab glassware for Three.js that knows how much it holds: set a volume in mL and the liquid finds its height, pours when you tip the glass, and drips from a tap.

![A tipped beaker pours into a conical flask](docs/demo.png)

[Pour it yourself in your browser](https://kimtechpreneur.github.io/three-glassware/)

## Install

```
npm install three-glassware three
```

## Pour something

```ts
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour, Shade, studio } from "three-glassware";
import { everyFrame, renderer, scene } from "./scene.ts";

// Glass needs something to reflect.
scene.environment = studio(renderer);

const flask = new ConicalFlask();
const beaker = new Beaker();
beaker.volume = 150;
beaker.color.set("darkorange");
beaker.tip(1.6, new Vector3(0.012, 0.16, 0));

const pour = new Pour(beaker, flask);
scene.add(flask, beaker, pour, new Shade(flask));
everyFrame((seconds) => pour.update(seconds));
```

Two seconds later the flask holds all 150 mL.

[Getting started](docs/getting-started.md) has the empty scene, `scene.ts`, to copy. If you have a scene of your own, call `pour.update` in its loop.

## Items

Everything is life size. One unit is one metre, and 1 mL is the same as 1 cm³.

| | Sizes |
|---|---|
| `Beaker` | 50 to 1000 mL |
| `ConicalFlask`, also called Erlenmeyer flask | 50 to 1000 mL |
| `RoundBottomFlask` | 50 to 2000 mL |
| `VolumetricFlask`, with a stopper | 50 to 1000 mL |
| `MeasuringCylinder`, also called graduated cylinder | 25 to 1000 mL |
| `TestTube` | 20 to 100 mL |
| `ReagentBottle`, with a stopper | 100 to 500 mL |
| `Burette`, also spelled buret | 50 mL |
| `Pipette`, also spelled pipet | 25 mL |
| `Dropper` | 1.5 mL |
| `SeparatingFunnel`, with a tap and a stopper | 100 to 500 mL |
| `Funnel` | 35 and 70 mm wide |
| `PetriDish`, with a lid, and `WatchGlass` | 60 to 100 mm wide |
| `OpenVessel` | your own shape |

`new Beaker()` holds 250 mL and `new Beaker(600)` holds 600. [Items](docs/items.md) lists every size and control.

There is equipment to go with it: `Stand` with its clamps, `TestTubeRack`, `Tripod`, `BunsenBurner` and `Hotplate`. And there are effects: `Bubbles`, `Steam`, `Flame`, `Plume` and `Precipitate`.

## Ready scenes

A React project that uses [shadcn/ui](https://ui.shadcn.com) can add a finished scene with one command, for example a titration:

```
npx shadcn@latest add https://kimtechpreneur.github.io/three-glassware/r/titration.json
```

There are four: `pouring-beaker`, `titration`, `boiling-flask` and `glassware-shelf`. All but the titration take the colours of your theme.

## Guides

- [Getting started](docs/getting-started.md)
- [Items](docs/items.md)
- [Pouring and dripping](docs/pouring.md)
- [Pick up and pour by hand](docs/dragging.md), with mouse, touch and keyboard
- [Build a titration](docs/titration.md), with pH and indicators
- [Bubbles, steam, solids and flames](docs/effects.md)
- [How glass and liquid look](docs/look.md)
- [React Three Fiber](docs/react.md)
- [Your own glassware](docs/your-own-glassware.md)
- [Phones](docs/phones.md)

## Good to know

- It needs Three.js 0.160 or newer and its `WebGLRenderer`. `WebGPURenderer` is not supported.
- The first example adds about 19 kB to your page, compressed, on top of Three.js.
- Volumes, levels and flow work without a page, so you can also use them on a server or in a worker.
- It is a model for teaching and for games. Do not plan or measure real laboratory work with it.

## Contribute

A new item is a good place to start, because most of it is a list of points. [CONTRIBUTING.md](CONTRIBUTING.md) goes through it.

[MIT](LICENSE)
