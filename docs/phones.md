# Phones

A phone has a small battery and a screen with a lot of pixels. These steps help the most, with the biggest saving first.

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

## Draw only while something moves

A lab scene is still most of the time. When nothing moves, do not draw. The phone stays cool and the picture is the same.

```ts
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour } from "three-glassware";
import { camera, renderer, scene } from "./scene.ts";

const flask = new ConicalFlask();
const beaker = new Beaker();
const pour = new Pour(beaker, flask);
beaker.volume = 150;
scene.add(flask, beaker, pour);

let awake = 0;
/** Keeps drawing for two more seconds, so the surface can calm down. */
const wake = () => { awake = 2; };
addEventListener("resize", wake);

const lip = new Vector3(0.012, 0.16, 0);
function tilt(angle: number) {
  beaker.tip(angle, lip);
  wake();
}

// This loop takes the place of the one in scene.ts.
let last = performance.now();
renderer.setAnimationLoop((time) => {
  const seconds = (time - last) / 1000;
  last = time;
  if (beaker.outflow > 0 || pour.inFlight > 0) wake();
  if (awake <= 0) return;
  awake -= seconds;
  pour.update(seconds);
  renderer.render(scene, camera);
});

tilt(1.6);
```

Call `wake` for everything that changes the picture, such as a slider or a turn of the camera.

## Limit the pixels

```ts
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
```

Many phones report a ratio of 3 or more. This is what five vessels in a row cost on a laptop with Intel UHD 630 graphics, in a scene of 1184 by 625 pixels:

| Pixel ratio | 1 | 1.5 | 2 | 3 |
|---|---|---|---|---|
| Milliseconds for each frame | 11 | 21 | 35 | 70 |

For 60 frames a second there are about 16. If 1.5 is still slow, try 1. A slow phone pours as fast as a quick one, down to 2 frames a second.

## Count your glass

Light is followed through the glass and the liquid in every pixel they cover. So the cost depends on how much of the screen is glass, and on how many layers lie behind each other. We have not measured a real phone yet, so test on yours.

| Item, half full | Draw calls | Triangles |
|---|---|---|
| `TestTube` | 4 | 6,528 |
| `Beaker` | 6 | 24,340 |
| `ConicalFlask` | 6 | 16,508 |
| `MeasuringCylinder` | 8 | 32,804 |
| `Burette` | 13 | 23,482 |
| `Pipette` | 13 | 22,898 |
| `SeparatingFunnel` | 15 | 38,410 |

Memory is seldom the problem. Equal items share their shapes, and all print comes from one sheet of letters.

## One heavy effect at a time

On the same laptop, many plumes at once or a solid while it forms took up to 7 ms, almost half a frame. [Effects](effects.md) says which ones are heavy.

## Free what you no longer need

```ts
function putAway() {
  for (const item of [pour, beaker, flask]) {
    item.removeFromParent();
    item.dispose();
  }
}
```

## Make it work with a finger

- Give sliders and buttons at least 44 by 44 pixels.
- If a finger drags something in the scene, set `renderer.domElement.style.touchAction = "none"`. Otherwise the page scrolls at the same time. [`Hands`](dragging.md) does not need this. With it, a finger on an empty part of the canvas still scrolls the page.
- Leave room at the side of the scene, so that people can still scroll past it.

## Try it on a real phone

```
npm run dev -- --host
```

Open the second address on a phone that uses the same Wi-Fi. The phone view on your computer shows the size of the screen. It does not show the speed of the phone.

Did you measure a phone? [Tell us](https://github.com/KimTechpreneur/three-glassware/issues) the model and the frames per second. We want this page to have real numbers.
