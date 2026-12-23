# Pouring and dripping

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

## Fill a vessel

```ts
import { Color, Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Pipette, Pour } from "three-glassware";
import { everyFrame, scene } from "./scene.ts";

const beaker = new Beaker();
beaker.volume = 150;
beaker.color.set("teal");
scene.add(beaker);
```

`volume` is in mL. It stops at 0 and at `capacity`, so `beaker.volume = 9999` fills it to the brim. A 250 mL beaker holds 322 mL to the brim, because the top mark is not the top.

## Tip it

```ts
const lip = new Vector3(0.012, 0.16, 0);
beaker.tip(1.6, lip);
```

`tip` takes an angle in radians and the point where the lip should stay. You can also turn the beaker yourself with `rotation.z`. A positive angle leans it towards its lip.

When it starts to pour depends on what is inside:

| In the 250 mL beaker | Pours from |
|---|---|
| 200 mL | 44° |
| 150 mL | 54° |
| 100 mL | 62° |
| 50 mL | 72° |

It keeps what the tipped shape can still hold. To empty it, tip it past 90°.

## Catch it

```ts
const flask = new ConicalFlask();
const pour = new Pour(beaker, flask);
scene.add(flask, pour);

everyFrame((seconds) => pour.update(seconds));
```

A `Pour` joins two vessels. It moves the liquid, draws it and mixes the colours. It needs the seconds since the last frame, and `everyFrame` passes them on.

You can miss. The liquid falls as it would on a bench, faster and thinner on the way down, and what lands beside the flask is gone. So is what runs over when the flask is full. `pour.spilled` counts both, in mL.

Aim matters. The stream leaves the lip with some speed, so hold the lip a little behind the middle of the mouth, and low. The point above is 12 mm behind the middle and 15 mm above the glass, and all 150 mL arrive.

`pour.inFlight` is what is in the air at this moment. Add up both vessels, `inFlight` and `spilled`, and you always get what you began with.

To pour somewhere else, change `pour.to`. You can do it while liquid is in the air, which then falls into the new vessel, or beside it.

To start over, set the volumes again and call `pour.reset()`. It takes away what is in the air and sets `spilled` to 0.

`beaker.outlet` is the point where liquid leaves, and `beaker.outflow` is how fast, in mL per second. Use them to line things up or to play a sound.

## Drip from a burette

```ts
const burette = new Burette();
const under = new ConicalFlask();
under.position.x = 0.2;
burette.position.set(0.2, 0.16, 0);
burette.reading = 0;
burette.open = 0.05;

const drip = new Pour(burette, under);
scene.add(burette, under, drip);
everyFrame((seconds) => drip.update(seconds));
```

`reading` is the number on the scale. It counts down the tube as on a real burette, so 0 is full and 50 has let out 50 mL. `open` turns the tap, from 0 closed to 1.

| `open` | What you get from a full burette |
|---|---|
| 0.02 | About one drop a second |
| 0.05 | Three drops a second |
| 0.1 | Six drops a second |
| 0.15 and more | A stream |
| 1 | 2.9 mL a second |

It slows down as it empties, because there is less liquid above the tap. Fully open, 50 mL takes 24 seconds.

One drop is about 0.05 mL, so twenty drops make 1 mL. The size comes from the width of the tip. Drops join into a stream when more than eight fall in a second.

To count them, listen:

```ts
let drops = 0;
drip.addEventListener("drop", ({ volume }) => {
  drops += 1;
  console.log(`Drop ${drops}, ${volume.toFixed(3)} mL`);
});
```

## Empty a pipette

```ts
const pipette = new Pipette();
const cup = new Beaker();
cup.position.x = -0.12;
pipette.position.set(-0.12, 0.11, 0);
pipette.volume = 25;
pipette.open = 1;

const release = new Pour(pipette, cup);
scene.add(pipette, cup, release);
everyFrame((seconds) => release.update(seconds));
```

It lets out 25 mL in about seven seconds.

The origin of a burette or a pipette is its tip, so its `position` is where the liquid comes out.

## Let it swing

```ts
let time = 0;
everyFrame((seconds) => {
  time += seconds;
  cup.position.x = -0.12 + 0.01 * Math.sin(12 * time);
  cup.update(seconds);
});
```

This shakes the beaker, and the liquid in it swings. The line that does it is `cup.update(seconds)`. When the beaker stops, the surface calms down. Without that line it stays level, which is right for a vessel that stands still.

## Mix colours

```ts
const mixed = new Beaker(50);
mixed.position.x = 0.1;
mixed.volume = 20;
mixed.color.set("yellow");
mixed.receive(20, new Color("dodgerblue"));
scene.add(mixed);
```

`receive` adds liquid without a stream. The new colour is the light that gets through both liquids, so yellow and blue give green, and water makes a colour paler.

This is colour and not chemistry. For pH and indicators, see [Build a titration](titration.md). Keep the two apart: when coloured liquid meets a `Solution`, it counts as water, and its colour is gone.

## Put it away

```ts
pour.removeFromParent();
pour.dispose();
```

`dispose` frees the graphics memory. Do it for vessels too when you no longer need them.
