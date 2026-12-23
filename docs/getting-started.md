# Getting started

By the end of this page a beaker pours 150 mL of blue liquid into a flask, in your own browser. You need [Node](https://nodejs.org) and a terminal.

## 1. Make a page

```
npm create vite@latest bench -- --template vanilla-ts
cd bench
npm install three three-glassware
npm install --save-dev @types/three
```

If the first command asks whether to start the page now, say no.

## 2. Copy the scene

Replace everything in `src/main.ts` with this:

```ts
import { NeutralToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { Beaker, ConicalFlask, Pour, Shade, studio } from "three-glassware";

const renderer = new WebGLRenderer({ antialias: true });
renderer.toneMapping = NeutralToneMapping;
renderer.setClearColor("white");
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.style.margin = "0";
document.body.replaceChildren(renderer.domElement);

// Glass needs something to reflect.
const scene = new Scene();
scene.environment = studio(renderer);

const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 10);
camera.position.set(0.1, 0.23, 0.55);
camera.lookAt(0.025, 0.12, 0);

const flask = new ConicalFlask();
const beaker = new Beaker();
beaker.volume = 150;
beaker.color.set("royalblue");
const lip = new Vector3(0.012, 0.16, 0);

const pour = new Pour(beaker, flask);
scene.add(flask, beaker, pour, new Shade(flask));

let angle = 0.3;
let last = performance.now();
renderer.setAnimationLoop((time) => {
  const seconds = (time - last) / 1000;
  last = time;

  // Angles are in radians. 1.6 is a little past level.
  angle = Math.min(1.6, angle + seconds / 2);
  beaker.tip(angle, lip);
  pour.update(seconds);
  renderer.render(scene, camera);
});
```

## 3. Run it

```
npm run dev
```

Open the address that it prints. The beaker tips, waits until the liquid reaches the lip, and pours. After about four seconds all 150 mL are in the flask.

![A beaker pours blue liquid into a flask](first-pour.png)

## What each part does

- **`volume`** is what the vessel holds, in mL. 1 mL is the same as 1 cm³.
- **`color`** is a Three.js `Color`. Change it in place, with `color.set(...)`.
- **`tip(angle, at)`** leans the beaker over its lip. The lip stays at the point you give, so the stream does not wander.
- **`studio`** is a small photo studio for the glass to reflect, and **`Shade`** is the shadow on the bench.
- **`Pour`** moves the liquid. It asks the beaker how fast it is pouring, draws the stream and fills the flask. It works when you call `update` with the seconds since the last frame.

Sizes are real. One unit is one metre, so the beaker is 0.095 units tall. If your scene uses another scale, scale the glass: `beaker.scale.setScalar(10)`.

## If something looks wrong

| You see | Try |
|---|---|
| Grey, dull glass | Set `scene.environment`, as above |
| Nothing at all | The glass is small. Move the camera closer and set its `near` to 0.01 |
| Liquid that never leaves | Call `pour.update` in every frame |
| Pouring that starts late | That is the beaker being honest. With 150 mL it pours from 54 degrees, with 50 mL from 72 |
| Liquid that falls beside the flask | Move the lip. The stream leaves the beaker with some speed, so aim a little behind the middle of the neck |
| `NeutralToneMapping` is missing | Your Three.js is older than 0.162. Use `ACESFilmicToneMapping` |

## Next

- [Items](items.md): every flask, funnel and bottle, with its sizes
- [Pouring and dripping](pouring.md): burettes, pipettes and single drops
- [Your own glassware](your-own-glassware.md): draw a shape and fill it
- [How glass and liquid look](look.md): light, colour and backgrounds
- [Build a titration](titration.md): the whole experiment
