# Build a titration

In a titration you find out how strong an acid is. You add a base of known strength, drop by drop, until the colour changes. Then you read the burette and do one line of maths.

At the end of this page you have the whole experiment in your browser, with a tap to turn, a scale to read and an answer to find. It takes about 50 lines of code.

> **This is a model for teaching. It is never a guide for real laboratory work.** Do not use it to choose amounts, strengths or safety measures.

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each block in `src/main.ts`, below the one before.

## 1. The glass

A stand holds the burette above the flask. The flask is 145 mm tall, so a tip at 160 mm above the plate leaves a small gap. The clamp closes 110 mm above the tip, below the scale, so it hides no line.

```ts
import { BoxGeometry, Mesh, MeshBasicMaterial } from "three";
import { Burette, ConicalFlask, Hands, Shade, Solution, Stand } from "three-glassware";
import { camera, everyFrame, renderer, scene } from "./scene.ts";

const stand = new Stand();
const burette = new Burette();
const flask = new ConicalFlask();
stand.hold(burette, stand.top + 0.16, 0.11);
flask.position.y = stand.top + 0.001;

const paper = new Mesh(new BoxGeometry(0.11, 0.001, 0.11), new MeshBasicMaterial({ color: "white" }));
paper.position.y = stand.top + 0.0005;
scene.add(stand, paper, flask, new Shade(stand));
```

The first pink is faint. A sheet of white paper under the flask helps you see it, as in a real laboratory.

## 2. What is in it

A `Solution` is water with something dissolved in it. Strengths are in mol/L and volumes in mL.

The acid gets a strength that nobody knows, not even you. Three drops of phenolphthalein go into it. This indicator is clear in acid and pink in base.

```ts
const secret = 0.08 + Math.random() * 0.04;
const acid = new Solution({ HCl: secret }, 25);
acid.drip("phenolphthalein");
flask.contents = acid;

burette.contents = new Solution({ NaOH: 0.1 }, 50);
burette.reading = 0;
```

A vessel with `contents` takes its volume and its colour from them. When two solutions meet, they mix and react.

`reading` fills the burette up to a line on its scale. 0 is at the top.

## 3. A tap to turn

`Hands` lets people turn the tap with a mouse, a finger or the keyboard, and it pours by itself.

```ts
burette.name = "Burette";
flask.name = "Flask";
const hands = new Hands(camera, renderer.domElement, [burette, flask]);
hands.describe = (vessel) => {
  if (vessel !== flask) return "";
  return acid.pH > 8.2 ? "pink" : "clear";
};
scene.add(hands);
```

`describe` is for people who cannot see the colour. A screen reader says it with the name of the flask, and says it again when it changes. So the end point can be heard.

## 4. A scale to read

A small panel goes over the scene. Its box moves the camera to the scale.

```ts
document.body.insertAdjacentHTML("beforeend", `
  <div style="position: fixed; left: 16px; bottom: 16px; padding: 0 16px; border-radius: 8px; background: white; font: 18px system-ui">
    <p>pH <span id="acidity"></span></p>
    <p><label><input id="near" type="checkbox"> Read the scale</label></p>
    <p><label>Strength of the acid <input id="answer" type="number" step="0.0001" min="0" style="width: 5em"></label> mol/L</p>
    <p id="result" role="status"></p>
  </div>`);

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const near = find<HTMLInputElement>("near");
const answer = find<HTMLInputElement>("answer");

everyFrame((seconds) => {
  hands.update(seconds);
  find("acidity").textContent = acid.pH.toFixed(2);

  // Your eye has to be level with the surface, as with a real burette.
  if (near.checked) camera.position.set(0, burette.level, 0.1);
  else camera.position.set(0.1, 0.25, 0.65);
  camera.lookAt(0, near.checked ? burette.level : 0.14, 0);
});
```

Run it and drag the tap up. It stays where you let go. The first part of the way gives single drops. With the keyboard, press Tab to get to the burette and Enter to start and stop the drops.

For a long time nothing seems to happen. The pH climbs slowly from 1. When it passes 2.5, let single drops fall. One of them turns the flask pink. Close the tap.

Nobody wrote a line that says "turn pink now". The colour follows from the pH, and the pH follows from what is in the flask.

![The flask on its white paper is pink and the tap is closed](titration.png)

## 5. Read the burette

Tick the box.

![The scale of the burette at eye level](titration-scale.png)

There is a line every 0.1 mL, and you can guess the last digit between two lines. The number on the scale is what you let out.

In a real burette the surface curves up at the glass. That curve is the meniscus, and you read its lowest point. Here the surface is flat. Seen from the side it is a thin grey band, and you read the middle of it.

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

The surface is flat, without a meniscus. The flask mixes at once, so there is no pink swirl that fades when you shake it. Values of pH in strong or salty solutions can differ from a real meter by a few tenths. The [chemistry notes](../src/chemistry/README.md) list the limits and the source of every number.
