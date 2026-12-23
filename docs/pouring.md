# Pouring and dripping

The samples on this page follow each other. They use a `scene` that already draws, such as the one in [Getting started](getting-started.md).

## Fill a vessel

```ts
import { Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Pipette, Pour } from "three-glassware";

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

// Every frame, with the seconds since the last one:
pour.update(seconds);
```

A `Pour` joins two vessels. It moves the liquid, draws it and mixes the colours.

You can miss. The liquid falls as it would on a bench, faster and thinner on the way down, and what lands beside the flask is gone. So is what runs over when the flask is full. `pour.spilled` counts both, in mL.

Aim matters. The stream leaves the lip with some speed, so hold the lip a little behind the middle of the mouth, and low. The point above is 12 mm behind the middle and 15 mm above the glass, and all 150 mL arrive.

`pour.inFlight` is what is in the air at this moment. Add up both vessels, `inFlight` and `spilled`, and you always get what you began with.

To pour somewhere else, make a new `Pour`. Keep updating the old one until its `inFlight` is 0, or its last drops hang in the air.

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

// Every frame:
drip.update(seconds);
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
cup.position.x = 0.35;
pipette.position.set(0.35, 0.11, 0);
pipette.volume = 25;
pipette.open = 1;

const release = new Pour(pipette, cup);
scene.add(pipette, cup, release);

// Every frame:
release.update(seconds);
```

It lets out 25 mL in about seven seconds.

The origin of a burette or a pipette is its tip, so its `position` is where the liquid comes out.

## Let it swing

```ts
// Every frame, for a vessel that you move:
flask.update(seconds);
```

The surface now leans and swings when you move the flask, and then calms down. Without this line it stays level, which is right for a vessel that stands still.

## Mix colours

```ts
flask.receive(10, beaker.color);
```

`receive` adds liquid without a stream. Colours mix by volume: 75 mL of red and 25 mL of blue give three parts red and one part blue. This is paint, not chemistry. For pH and indicators, see [Build a titration](titration.md).

## Put it away

```ts
pour.removeFromParent();
pour.dispose();
```

`dispose` frees the graphics memory. Do it for vessels too when you no longer need them.
