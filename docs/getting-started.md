# Getting started

By the end of this page a beaker pours 150 mL into a flask, in your own browser. You need [Node](https://nodejs.org) and a terminal.

## 1. Make a page

```
npm create vite@latest bench -- --template vanilla-ts
cd bench
npm install three three-glassware
npm install --save-dev @types/three
```

If the first command asks whether to start the page now, say no.

## 2. An empty scene

Make a new file, `src/scene.ts`, and copy this into it. Every guide here starts from this file, so you need it once.

```ts
import { NeutralToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { studio } from "three-glassware";

export const renderer = new WebGLRenderer({ antialias: true });
renderer.toneMapping = NeutralToneMapping;
renderer.setClearColor("white");
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.body.style.margin = "0";
document.body.replaceChildren(renderer.domElement);

// Glass needs something to reflect.
export const scene = new Scene();
scene.environment = studio(renderer);

export const camera = new PerspectiveCamera(30, 1, 0.01, 10);
camera.position.set(0.1, 0.23, 0.55);
camera.lookAt(0.025, 0.12, 0);

function fit() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // On a narrow page this zooms out, so that 21 cm of the bench stay in view.
  camera.zoom = Math.min(1, camera.aspect * 1.4);
  camera.updateProjectionMatrix();
}
fit();
addEventListener("resize", fit);

const acts: ((seconds: number) => void)[] = [];
/** Runs `act` in every frame, with the seconds since the last one. */
export const everyFrame = (act: (seconds: number) => void) => { acts.push(act); };

let last = performance.now();
renderer.setAnimationLoop((time) => {
  for (const act of acts) act((time - last) / 1000);
  last = time;
  renderer.render(scene, camera);
});
```

## 3. The glass

Replace everything in `src/main.ts` with this:

```ts
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour, Shade } from "three-glassware";
import { everyFrame, scene } from "./scene.ts";

const flask = new ConicalFlask();
const beaker = new Beaker();
beaker.volume = 150;
beaker.color.set("darkorange");

const pour = new Pour(beaker, flask);
scene.add(flask, beaker, pour, new Shade(flask));

const lip = new Vector3(0.012, 0.16, 0);
let angle = 0.3;
everyFrame((seconds) => {
  // Angles are in radians. 1.6 is a little past level.
  angle = Math.min(1.6, angle + seconds / 2);
  beaker.tip(angle, lip);
  pour.update(seconds);
});
```

## 4. Run it

```
npm run dev
```

Open the address that it prints. The beaker tips, waits until the liquid reaches the lip, and pours. After about four seconds all 150 mL are in the flask.

![A beaker pours into a flask](first-pour.png)

## What each part does

- **`volume`** is what the vessel holds, in mL. 1 mL is the same as 1 cm³.
- **`color`** is a Three.js `Color`. Change it in place, with `color.set(...)`.
- **`tip(angle, at)`** leans the beaker over its lip. The lip stays at the point you give, so the stream does not wander.
- **`studio`** is a small photo studio for the glass to reflect, and **`Shade`** is the shadow on the bench.
- **`Pour`** moves the liquid. It asks the beaker how fast it is pouring, draws the stream and fills the flask. It works when you call `update` with the seconds since the last frame, and `everyFrame` passes them on.

Sizes are real. One unit is one metre, so the beaker is 0.095 units tall. If your scene uses another scale, scale the glass: `beaker.scale.setScalar(10)`.

## If something looks wrong

| You see | Try |
|---|---|
| Grey, dull glass | Set `scene.environment`, as above |
| Nothing at all | The glass is small. Move the camera closer and set its `near` to 0.01 |
| Liquid that never leaves | Call `pour.update` in every frame |
| Glass that is cut off on a phone | Keep the `fit` function in `scene.ts`. It answers to the size of the page |
| Pouring that starts late | That is the beaker being honest. With 150 mL it pours from 54 degrees, with 50 mL from 72 |
| Liquid that falls beside the flask | Move the lip. The stream leaves the beaker with some speed, so aim a little behind the middle of the neck |
| `NeutralToneMapping` is missing | Your Three.js is older than 0.162. Use `ACESFilmicToneMapping` |

## Next

`src/main.ts` is yours again. For any of these guides, empty it and keep `src/scene.ts`.

The first sample of a guide often imports names for the samples below it. Your editor shows them in grey, and `npm run build` may refuse them until you use them. `npm run dev` does not mind.

- [Items](items.md): every flask, funnel and bottle, with its sizes
- [Pouring and dripping](pouring.md): burettes, pipettes and single drops
- [Pick up and pour by hand](dragging.md): mouse, touch and keyboard
- [Your own glassware](your-own-glassware.md): draw a shape and fill it
- [How glass and liquid look](look.md): light, colour and backgrounds
- [Build a titration](titration.md): the whole experiment
