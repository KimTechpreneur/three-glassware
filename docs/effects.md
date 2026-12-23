# Bubbles, steam, solids and flames

Five effects bring a scene to life. Each one is an object that you add to the scene and move on with `update` in every frame.

| | What you see | What drives it |
|---|---|---|
| `Bubbles` | Gas that forms on the glass, rises and bursts | `rate`: 0.2 is a gentle fizz and 1 is a rolling boil |
| `Steam` | Vapour that leaves by the mouth | `rate`: a little over hot water, 1 over a full boil |
| `Flame` | The flame of a Bunsen burner | `gas` and `air`, from 0 to 1 |
| `Plume` | Colour that sinks and folds where liquid lands | Starts by itself when the vessel receives liquid |
| `Precipitate` | A solid that clouds the liquid and settles | Follows the `contents` of the vessel, or `share` |

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

## Boil water

```ts
import { Color, Vector3 } from "three";
import { Bubbles, BunsenBurner, Flame, RoundBottomFlask, Stand, Steam } from "three-glassware";
import { camera, everyFrame, scene } from "./scene.ts";

// Steam and flames show best on a dark page.
scene.background = new Color("#20242e");
camera.position.set(0.1, 0.3, 0.9);
camera.lookAt(0, 0.18, 0);

const stand = new Stand();
const burner = new BunsenBurner();
const flask = new RoundBottomFlask();
flask.volume = 140;
burner.position.y = stand.top;
stand.add(burner);
stand.hold(flask, 0.21);

const flame = new Flame();
const bubbles = new Bubbles(flask);
const steam = new Steam(flask);
scene.add(stand, flame, bubbles, steam);

flame.position.copy(burner.flame);
flame.roof = flask;
flame.air = 0.6;

function heat(share: number) {
  burner.gas = flame.gas = bubbles.rate = steam.rate = share;
}

heat(0.8);
everyFrame((seconds) => {
  for (const effect of [flame, bubbles, steam]) effect.update(seconds);
});
```

`burner.flame` is the place where a flame stands. `roof` is what the flame heats, so that it spreads under the glass.

There is no temperature in the kit. You decide when the water boils.

`air` turns the flame from the yellow safety flame at 0, through a soft blue one at 0.5, to a roaring one at 1.

## Drop colour into water

```ts
import { Beaker, Dropper, Plume, Pour } from "three-glassware";

const water = new Beaker();
const dropper = new Dropper();
const pour = new Pour(dropper, water);
const plume = new Plume(water, dropper.color);
water.volume = 150;
water.position.x = 0.18;
dropper.volume = 1;
dropper.color.set("crimson");
dropper.position.set(0.18, 0.11, 0);
dropper.open = 0.3;
scene.add(water, dropper, pour, plume);

everyFrame((seconds) => {
  pour.update(seconds);
  plume.update(seconds);
});
```

## Let a solid settle

`Precipitate` reads the `contents` of its vessel. When two [solutions](titration.md) meet and make a solid, a cloud forms and sinks to the floor.

```ts
import { Precipitate, Solution } from "three-glassware";

const silver = new Beaker();
silver.position.x = -0.2;
silver.contents = new Solution({ AgNO3: 0.1 }, 50);
const salt = new Beaker();
salt.contents = new Solution({ NaCl: 0.1 }, 50);
salt.tip(1.7, new Vector3(-0.2, 0.11, 0));

const meeting = new Pour(salt, silver);
const solid = new Precipitate(silver);
scene.add(silver, salt, meeting, solid);

everyFrame((seconds) => {
  meeting.update(seconds);
  solid.update(seconds);
});
```

Without chemistry, set `color` and `share` yourself. `share` is how many mL of settled solid each mL that comes in makes.

## Good to know

- **Show one heavy effect at a time on small computers.** Many plumes at once, or a solid while it forms, took 13 to 15 ms of a frame on a laptop with Intel UHD 630 graphics. A frame has about 16.
- **People can ask their device for less motion.** Effects then start with `calm` on, which makes them slower and stops the flicker. You can set `calm` yourself too.
- **The same `seed` gives the same picture.** It is the last argument of every effect, and helps when you compare pictures in a test.
