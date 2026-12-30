# Pick up and pour by hand

`Hands` lets people pick up glassware, carry it and pour from it, with a mouse, a finger or the keyboard. They can also turn taps and press fillers.

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

## Make a scene draggable

```ts
import { Beaker, ConicalFlask, Hands } from "three-glassware";
import { camera, everyFrame, renderer, scene } from "./scene.ts";

const beaker = new Beaker();
const flask = new ConicalFlask();
beaker.name = "Beaker";
flask.name = "Flask";
beaker.volume = 150;
beaker.color.set("crimson");
beaker.position.x = 0.08;
flask.position.x = -0.04;

const hands = new Hands(camera, renderer.domElement, [beaker, flask]);
scene.add(beaker, flask, hands);

everyFrame((seconds) => {
  hands.update(seconds);
  for (const vessel of hands.vessels) vessel.update(seconds);
});
```

Screen readers say the `name` of a vessel, so give each one a name. `Hands` pours by itself. The vessels in it need no `Pour`.

`hands.vessels` is a list that you can change at any time. `hands.dispose()` ends it all.

For a button that starts over, call `hands.reset()` first. It lets go of everything and takes away what is in the air. Then set the positions, rotations and volumes again.

## The gesture

1. **Drag a vessel near another one.** Its lip goes over the mouth by itself, and an arrow shows the way.
2. **Drag up to pour.** Higher is faster, and a still hand keeps the stream steady.
3. **Drag down to stop.** Up again pours again.
4. **Move away or let go** to put the vessel down.

It takes one finger or one mouse button. Stoppers come out before a pour and go back in afterwards.

A tap opens when you drag it up and stays where you leave it. The first part of the way gives single drops. A filler works while you press it down, and springs back.

## Keyboard

| Key | On a vessel | On a tap or filler |
|---|---|---|
| Tab | Goes to the next one | The same |
| Enter | Picks it up or puts it down | Closes it, or opens it to single drops |
| Escape | Puts it down | |
| Left and right | Move it, also over the next mouth | |
| Up and down | Move it back and forth. Over a mouth, up pours and down stops | Open and close it |

What happens is also said in words, such as "Beaker, 80 mL, pouring into Flask". To leave out the keyboard and the words, pass `{ labels: false }` as the last argument.

`Hands` does not say what colour a liquid has. If the colour matters, say it yourself:

```ts
hands.describe = (vessel) => (vessel.volume > 0 ? "red" : "empty");
```

These words follow the name and the volume, and a change is read out at once. [Build a titration](titration.md) uses this for the end point.

## Equipment

A vessel that is let go over a `Hotplate`, a `Tripod` or the plate of a `Stand` stands on it. Anywhere else it stands on the bench. It goes over or round equipment, not through it. Clamps are the exception, since vessels pass through them.

`Hands` finds the equipment in the scene by itself, each time something is picked up. If your bench is not at height zero, set `hands.bench`.

## Events

```ts
hands.addEventListener("pourend", ({ to, volume, spilled }) => {
  console.log(`${volume.toFixed(1)} mL into ${to?.name ?? "nothing"}, ${spilled.toFixed(1)} mL lost`);
});
```

| Event | When | What it carries |
|---|---|---|
| `grab` | A vessel, tap or filler is taken hold of | `vessel` |
| `aim` | A lip is over a mouth and can pour | `vessel`, `below` |
| `pourstart` | Liquid starts to leave | `pour`, `to` |
| `pourend` | The last of it has landed, or the vessel below changes | `pour`, `to`, `volume`, `spilled` |
| `release` | It is let go | `vessel` |

`to` is missing when nothing is below and the liquid runs on to the bench.

## What cannot be carried

- `Burette`, `Pipette`, `Dropper` and `SeparatingFunnel` hang where you place them. Their taps and fillers work.
- `Funnel` stays where it is. You can pour into it.
- Equipment stays where it is too.
- A test tube goes back into its own hole of the rack, and not into another one. A flask goes back into its clamp in the same way.

## Good to know

- **The page still scrolls.** A finger on an empty part of the canvas scrolls the page, and camera controls such as `OrbitControls` keep working there.
- **The highlight has a colour.** Change it with `hands.accent.set("orange")`. The blue one is weak on a dark page.
- **People can ask their device for less motion.** Vessels then follow the hand directly and do not lean.
- **Seen from low down, it is hard to move things back and forth.** A camera that looks down by 30 degrees or more makes it easy.
- There is no React component for it yet.
