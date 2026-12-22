# three-glassware

Lab glassware for Three.js that fills, pours and drips by real volume.

![A beaker pouring blue liquid into a conical flask in the demo](docs/demo.png)

Set a volume in cm³ and the liquid settles at the right height for the shape. Tip a beaker and it pours once the liquid reaches the rim. Open a burette tap a little and it drips, 0.05 cm³ at a time.

## Install

```
npm install three-glassware three
```

It needs Three.js 0.160 or newer and its `WebGLRenderer`.

## Example

```ts
import { Beaker, ConicalFlask, Pour } from "three-glassware";

const flask = new ConicalFlask();
const beaker = new Beaker();
beaker.position.set(0.095, 0.18, 0);
beaker.rotation.z = 1;
beaker.volume = 150;
beaker.color.set("royalblue");

const pour = new Pour(beaker, flask);
scene.add(flask, beaker, pour);

// In your render loop, with the seconds since the last frame:
pour.update(seconds);
```

Glass needs something to reflect, so give your scene an `environment`. The `RoomEnvironment` that comes with Three.js is enough, as [demo/main.ts](demo/main.ts) shows.

## Items

| Class | Marked to | Its own controls |
|---|---|---|
| `Beaker` | 200 cm³ | Tip it with a positive `rotation.z` to pour from the lip |
| `ConicalFlask` | 150 cm³ | Tip it any way to pour |
| `Burette` | 50 cm³ | `reading` on the scale, `open` from 0 to 1 |
| `Pipette` | 25 cm³ | `open` from 0 to 1 |

Every item is a Three.js `Group` with:

- `volume`: what it holds, in cm³
- `capacity`: the most it can hold
- `color`: the colour of the liquid, a Three.js `Color`
- `level`: the world height of the surface
- `receive(cm3, color)`: adds liquid and mixes the colours by volume
- `dispose()`: frees its graphics memory

`Pour(from, to)` carries liquid from one item to another. It becomes a stream or single drops depending on the flow. Add it to the scene itself, not inside another object, and keep the outlet above the item below.

Sizes are real, with one unit to a metre, so a beaker is 0.08 units tall. Scale the items as you like.

## Run the demo

```
npm install
npm run dev
```

`npm test` checks the volumes, levels and pouring.

## License

MIT
