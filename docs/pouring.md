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

`volume` is in mL. It stops at 0 and at `capacity`, so `beaker.volume = 9999` fills it to the brim, which is 219 mL.

## Tip it

```ts
const lip = new Vector3(0, 0.18, 0);
beaker.tip(1.2, lip);
```

`tip` takes an angle in radians and the point where the lip should stay. You can also turn the beaker yourself with `rotation.z`. A positive angle leans it towards its lip.

When it starts to pour depends on what is inside:

| In the beaker | Pours from |
|---|---|
| 200 mL | 13° |
| 150 mL | 39° |
| 100 mL | 54° |
| 50 mL | 67° |

It keeps what the tipped shape can still hold. To empty it, tip it past 90°.

## Catch it

```ts
const flask = new ConicalFlask();
const pour = new Pour(beaker, flask);
scene.add(flask, pour);

// Every frame, with the seconds since the last one:
pour.update(seconds);
```

A `Pour` joins two vessels. It moves the liquid, draws it and mixes the colours. To pour from one beaker into two flasks, make two of them.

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

| `open` | What you get |
|---|---|
| 0.02 | About one drop a second |
| 0.05 | Three drops a second |
| 0.13 | Nearly eight drops a second |
| 0.14 and more | A stream |
| 1 | 3 mL a second |

One drop is 0.05 mL, so twenty drops make 1 mL. The change to a stream comes at 0.4 mL per second.

## Empty a pipette

```ts
const pipette = new Pipette();
const cup = new Beaker();
cup.position.x = 0.32;
pipette.position.set(0.32, 0.09, 0);
pipette.volume = 25;
pipette.open = 1;

const release = new Pour(pipette, cup);
scene.add(pipette, cup, release);

// Every frame:
release.update(seconds);
```

It lets out 5 mL a second, so 25 mL takes five seconds.

The origin of a burette or a pipette is its tip, so its `position` is where the liquid comes out.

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
