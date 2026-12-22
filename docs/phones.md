# Phones

A phone has a small battery and a screen with a lot of pixels. These steps help the most, with the biggest saving first. The samples use the `renderer`, `scene` and `camera` from [Getting started](getting-started.md).

## Draw only while something moves

A lab scene is still most of the time. When nothing moves, do not draw. The phone stays cool and the picture is the same.

```ts
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour } from "three-glassware";

const flask = new ConicalFlask();
const beaker = new Beaker();
const pour = new Pour(beaker, flask);
beaker.volume = 150;
scene.add(flask, beaker, pour);

let awake = 0;
/** Keeps drawing for two more seconds, so the last drops can land. */
const wake = () => { awake = 2; };

const lip = new Vector3(0, 0.18, 0);
function tilt(angle: number) {
  beaker.tip(angle, lip);
  wake();
}

let last = performance.now();
renderer.setAnimationLoop((time) => {
  const seconds = (time - last) / 1000;
  last = time;
  if (beaker.outflow > 0) wake();
  if (awake <= 0) return;
  awake -= seconds;
  pour.update(seconds);
  renderer.render(scene, camera);
});

tilt(1.2);
```

Call `wake` for everything that changes the picture: a slider, a new size of the page, a turn of the camera.

## Limit the pixels

```ts
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
```

Many phones report a ratio of 3 or more. Going from 3 to 2 draws fewer than half as many pixels, and few people see the difference. If it is still slow, try 1.5.

## Count your glass

Clear things cost more than solid ones, because what is behind them is drawn too. A row of twenty beakers that hide each other is slow. Five beakers side by side are not.

| Item, half full | Draw calls | Triangles |
|---|---|---|
| Beaker | 5 | 3,312 |
| Conical flask | 5 | 6,096 |
| Pipette | 7 | 5,832 |
| Burette | 15 | 4,084 |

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
- If a finger drags something in the scene, set `renderer.domElement.style.touchAction = "none"`. Otherwise the page scrolls at the same time.
- Leave room at the side of the scene, so that people can still scroll past it.

## Try it on a real phone

```
npm run dev -- --host
```

Open the second address on a phone that uses the same Wi-Fi. The phone view on your computer shows the size of the screen. It does not show the speed of the phone.

Did you measure a phone? [Tell us](https://github.com/KimTechpreneur/three-glassware/issues) the model and the frames per second. We want this page to have real numbers.
