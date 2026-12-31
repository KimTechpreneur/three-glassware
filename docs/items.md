# Items

Every item is a Three.js `Group`, so you place, turn and scale it like any other object. Everything is life size, and one unit is one metre. Most sizes come from laboratory standards and catalogues.

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

```ts
import { Beaker, Burette, PetriDish, ReagentBottle } from "three-glassware";
import { scene } from "./scene.ts";

const small = new Beaker();
const large = new Beaker(600);
large.volume = 400;
large.position.x = 0.12;
scene.add(small, large);
```

Without a number you get the size in bold. If you ask for a size that does not exist, the error names the ones that do.

## Vessels that you tip

| | Sizes | |
|---|---|---|
| `Beaker` | 50, 100, 150, **250**, 400, 600, 1000 mL | Has a lip |
| `ConicalFlask` | 50, 100, **250**, 500, 1000 mL | Also called Erlenmeyer flask |
| `RoundBottomFlask` | 50, 100, **250**, 500, 1000, 2000 mL | Needs something to hold it up |
| `VolumetricFlask` | 50, **100**, 250, 500, 1000 mL | Holds its size exactly at the ring. Has a stopper |
| `MeasuringCylinder` | 25, 50, **100**, 250, 500, 1000 mL | Also called graduated cylinder. Has a lip |
| `TestTube` | **20**, 70, 100 mL | Needs something to hold it up |
| `ReagentBottle` | 100, **250**, 500 mL | Comes with its stopper in |
| `PetriDish` | **100** mm | Has a lid |
| `WatchGlass` | 60, **80**, 100 mm | |

`tip(angle, at)` leans a vessel over its lip. [Pouring and dripping](pouring.md) shows how.

A round bottom flask and a test tube cannot stand by themselves. The equipment below holds them.

## Equipment

| | What it does | Controls |
|---|---|---|
| `Stand` | Holds glass in a clamp on its rod | `hold(item, height)` returns the `Clamp` |
| `TestTubeRack` | Six places for tubes of 20, 70 or 100 mL | `hold(tube, place)`, counted from 0 on the left |
| `Tripod` | Has a gauze to stand things on | `hold(item)` |
| `Hotplate` | Heats and stirs | `hold(item)`, `heat` and `stir` from 0 to 1 |
| `BunsenBurner` | Goes with a [`Flame`](effects.md) | `gas` from 0 to 1, and `flame`, the place where the flame stands |

```ts
import { ConicalFlask, Hotplate, RoundBottomFlask, Shade, Stand } from "three-glassware";
import { camera } from "./scene.ts";

// Equipment is big, so step back.
camera.position.set(0.1, 0.4, 1.2);
camera.lookAt(0.06, 0.17, 0);

const stand = new Stand();
stand.position.x = -0.17;
const round = new RoundBottomFlask();
const clamp = stand.hold(round, 0.15);

const hotplate = new Hotplate();
hotplate.position.x = 0.3;
hotplate.hold(new ConicalFlask());
hotplate.heat = 0.5;

scene.add(stand, new Shade(stand), hotplate, new Shade(hotplate));
```

Here the lowest point of the round flask is 150 mm above the bench. `clamp.position.y` moves the clamp and the glass up and down together.

What a piece holds is its child, so it moves along when you move the piece. `top` is the height of the surface that things stand on.

A hotplate turns its knobs, lights its lamp and turns a stirring bar. It does not make the water hot: [effects](effects.md) show that.

## Vessels that you open

| | Sizes | |
|---|---|---|
| `Burette` | **50** mL | `reading` is the number on its scale. An empty one reads 54.8, because there is room below the last line |
| `Pipette` | **25** mL | Comes with its rubber filler |
| `Dropper` | **1.5** mL | `open` squeezes the teat |
| `SeparatingFunnel` | 100, **250**, 500 mL | Has a tap and a stopper. Holds one liquid, because layers are not modelled |
| `Funnel` | 35, **70** mm | Always open, unless you set `open` to 0 |

`open` goes from 0, closed, to 1. A little lets out single drops. The origin of these items is the tip, so their `position` is where liquid comes out. The origin of a separating funnel is its tap, and the stem hangs 85 mm below.

## What every item has

| | |
|---|---|
| `volume` | What it holds, in mL. 1 mL is the same as 1 cm³ |
| `capacity` | The most it can hold, to the brim |
| `size` | What it is sold as, in mL or in mm |
| `color` | The colour of the liquid |
| `marks` | The colour of the print on the glass |
| `contents` | A `Solution`, if you want [chemistry](titration.md) |
| `cloud` | How cloudy the contents are, from 0 to 1. Read only |
| `level` | World height of the surface, or of its lowest point where it curves. Read only |
| `outlet`, `outflow` | Where liquid leaves, and how fast in mL per second. Read only |
| `receive(volume, color)` | Adds liquid, and returns what did not fit. Without a colour it is more of the same |
| `catches(point)` | Whether something that falls from this world point goes in |
| `update(seconds)` | Lets the surface swing when you move the item |
| `dispose()` | Frees its graphics memory |

`color` and `marks` are Three.js colours. Change them in place:

```ts
large.color.set("teal");
large.marks.set("white");
```

## Stoppers and lids

```ts
const bottle = new ReagentBottle();
bottle.volume = 200;
bottle.closed = false;

const dish = new PetriDish();
dish.closed = true;
```

While `closed` is true, nothing pours in or out. An item without a stopper or lid is always open. So if your bottle refuses to work, look at the stopper.

## Hear that it is empty

```ts
const burette = new Burette();
burette.addEventListener("empty", () => console.log("Time to fill it again"));
```

## Many of the same

Equal items share their shapes and one sheet of letters, so ten beakers take little more memory than one. Each still draws by itself. [Phones](phones.md) has the numbers.
