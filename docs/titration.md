# Build a titration

In a titration you find out how strong an acid is. You add a base of known strength, drop by drop, until the colour changes. Then you read the burette and do one line of maths.

At the end of this page you have the whole experiment in your browser, with a real tap to turn and a real answer to find. It takes about 80 lines. If this is your first scene, do [Getting started](getting-started.md) first.

> This is a model for teaching with pictures. Do not use it to choose amounts, strengths or safety measures for a real laboratory.

Put each block below the last one, in `src/main.ts`.

## 1. The room

The same as in Getting started, with the camera on the tap and the flask.

```ts
import { NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Burette, ConicalFlask, Pour, Solution } from "three-glassware";

const renderer = new WebGLRenderer({ antialias: true });
renderer.toneMapping = NeutralToneMapping;
renderer.setClearColor("white");
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.style.margin = "0";
document.body.replaceChildren(renderer.domElement);

const scene = new Scene();
scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;

const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 10);
camera.position.set(0, 0.25, 0.75);
camera.lookAt(0, 0.17, 0);
```

## 2. The glass

The burette stands over the flask. Its `position` is the tip of its jet, and the flask is 144 mm tall, so 160 mm leaves a small gap.

```ts
const burette = new Burette();
const flask = new ConicalFlask();
const pour = new Pour(burette, flask);
burette.position.y = 0.16;
scene.add(burette, flask, pour);
```

## 3. What is in it

A `Solution` is water with something dissolved in it. Strengths are in mol/L and volumes in mL.

The acid gets a strength that nobody knows, not even you. Three drops of phenolphthalein go in with it. This indicator is clear in acid and pink in base.

```ts
const secret = 0.08 + Math.random() * 0.04;
const acid = new Solution({ HCl: secret }, 25).drip("phenolphthalein");
flask.volume = acid.volume;

const base = new Solution({ NaOH: 0.1 }, burette.capacity);
burette.reading = 0;
```

The vessels show the liquid. The solutions know the chemistry. The next steps join them.

## 4. A tap to turn

```ts
document.body.insertAdjacentHTML("beforeend", `
  <div style="position: fixed; left: 24px; bottom: 24px; font: 18px system-ui">
    <p id="reading"></p>
    <label>Tap <input id="tap" type="range" min="0" max="0.5" step="0.01" value="0"></label>
    <p><label>Strength of the acid <input id="answer" type="number" step="0.001" min="0"></label> mol/L</p>
    <p id="result"></p>
  </div>`);

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tap = find<HTMLInputElement>("tap");
const answer = find<HTMLInputElement>("answer");
```

The slider stops at 0.5. Fully open, the last drops would be gone before you could stop.

## 5. Every frame

`pour.update` moves the liquid. Whatever landed in the flask since the last frame came from the burette, so the same volume moves from `base` to `acid`.

```ts
let last = performance.now();
renderer.setAnimationLoop((time) => {
  burette.open = tap.valueAsNumber;
  pour.update((time - last) / 1000);
  last = time;

  const landed = flask.volume - acid.volume;
  if (landed > 0) {
    acid.add(base.take(landed));
    // The flask is 7.7 cm wide, and more depth makes a stronger colour.
    flask.color.setRGB(...acid.color(7.7));
  }

  find("reading").textContent = `${burette.reading.toFixed(2)} mL added, pH ${acid.pH.toFixed(2)}`;
  renderer.render(scene, camera);
});
```

Run it and open the tap. For a long time nothing seems to happen. The pH climbs slowly from 1. Near the end, close the tap until single drops fall. One drop turns the flask pink.

## 6. Check the answer

Hydrochloric acid and sodium hydroxide react one to one. So the strength of the acid is the strength of the base, times the volume you added, divided by the volume of acid:

```
0.1 × 24.60 ÷ 25 = 0.0984 mol/L
```

Let the page mark it:

```ts
answer.onchange = () => {
  const off = Math.abs(answer.valueAsNumber - secret) / secret;
  find("result").textContent = off < 0.01
    ? "Within 1 percent. Good hands."
    : `It was ${secret.toFixed(4)}. You were ${(off * 100).toFixed(0)} percent off.`;
};
```

## Try this

- **Take away the pH number.** Now the learner has the colour and nothing else, as in a school laboratory.
- **Use vinegar.** Change `HCl` to `CH3COOH`. The pH starts near 2.9 and rises sooner, and the end is at the same volume.
- **Use the wrong indicator.** With `CH3COOH`, change `"phenolphthalein"` to `"methylOrange"`. It turns orange long before the end. That is why the choice of indicator matters.
- **Go too far.** One drop after the change costs about 0.2 percent. Count what five drops do to the answer.

## What the model leaves out

The flask mixes at once, so there is no pink swirl that fades when you shake it. Values of pH in strong or salty solutions can differ from a real meter by a few tenths. The [chemistry notes](../src/chemistry/README.md) list the limits and the source of every number.
