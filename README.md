<h1 align="center">three-glassware</h1>

<p align="center">Lab glassware for Three.js that knows how much it holds.<br>Set a volume in mL and the liquid finds its height, pours when you tip the glass, and drips from a tap.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/three-glassware"><img alt="Version on npm" src="https://img.shields.io/npm/v/three-glassware?color=1D5FBF"></a>
  <a href="https://github.com/KimTechpreneur/three-glassware/actions/workflows/check.yml"><img alt="Checks" src="https://github.com/KimTechpreneur/three-glassware/actions/workflows/check.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-1D5FBF"></a>
</p>

<p align="center">
  <a href="https://kimtechpreneur.github.io/three-glassware/"><b>Try it in your browser</b></a> ·
  <a href="https://kimtechpreneur.github.io/three-glassware/items/">See every item</a> ·
  <a href="docs/getting-started.md">Get started</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/KimTechpreneur/three-glassware/main/docs/demo.png">
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/KimTechpreneur/three-glassware/main/docs/pour-dark.webp">
  <img alt="A beaker tips and pours 150 mL into a conical flask. The two volumes change as it pours." src="https://raw.githubusercontent.com/KimTechpreneur/three-glassware/main/docs/pour-light.webp">
</picture>

- **Real volumes.** The level is right for the shape of the glass at any tilt, and the printed marks agree with it.
- **Nothing gets lost.** What leaves one vessel arrives in the next, or is counted in `spilled`.
- **Chemistry included.** Solutions know their pH, indicators change colour, and solids and gases form.
- **Made to be used.** Pick up and pour with a mouse, a finger or the keyboard. Screen readers hear what happens.
- **Small.** Three.js is the only thing it needs. There are components for React Three Fiber too.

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

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/KimTechpreneur/three-glassware/main/docs/items-dark.webp">
  <img alt="The 14 items with coloured liquids, from a beaker to a watch glass" src="https://raw.githubusercontent.com/KimTechpreneur/three-glassware/main/docs/items-light.webp">
</picture>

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

There are four: [`pouring-beaker`](https://kimtechpreneur.github.io/three-glassware/scenes/pouring-beaker/), [`titration`](https://kimtechpreneur.github.io/three-glassware/scenes/titration/), [`boiling-flask`](https://kimtechpreneur.github.io/three-glassware/scenes/boiling-flask/) and [`glassware-shelf`](https://kimtechpreneur.github.io/three-glassware/scenes/glassware-shelf/). All follow your theme, and the titration keeps the colours of its chemistry.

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
- The first example adds about 21 kB to your page, compressed, on top of Three.js.
- Volumes, levels and flow work without a page, so you can also use them on a server or in a worker.
- It is a model for teaching and for games. Do not plan or measure real laboratory work with it.

## Contribute

A new item is a good place to start, because most of it is a list of points. [CONTRIBUTING.md](CONTRIBUTING.md) goes through it. Found something odd? [Open an issue](https://github.com/KimTechpreneur/three-glassware/issues/new/choose).

If you teach with it or build something with it, a star helps others find it.

## License

[MIT](LICENSE)
