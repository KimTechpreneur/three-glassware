# How glass and liquid look

Glass has almost no colour of its own. You see it because of what it reflects and bends. So the light around it matters more than anything else on this page.

![Two beakers on a dark background, one with clear orange liquid and one with white chalk in water](look.png)

Start from the [empty scene](getting-started.md#2-an-empty-scene). Put each sample in `src/main.ts`, below the one before.

## Light

```ts
import { ACESFilmicToneMapping, Color, NeutralToneMapping } from "three";
import { Beaker, Shade, Solution } from "three-glassware";
import { renderer, scene } from "./scene.ts";

const beaker = new Beaker();
beaker.volume = 120;
beaker.color.set("teal");
scene.add(beaker, new Shade(beaker));
```

The light comes from one line in `scene.ts`, `scene.environment = studio(renderer)`. `studio` is a small photo studio, built in code. It is pale all round, with dark cards that draw the outlines and tall lamps that make the highlights. There is no image to load.

Any other environment works too, such as an HDR photo or the `RoomEnvironment` from Three.js. With no environment, glass looks flat and grey.

If a highlight covers something that you want to see, turn the light. If it is too strong, turn it down. Both need Three.js 0.163 or newer:

```ts
scene.environmentRotation.y = 0.4;
scene.environmentIntensity = 0.9;
```

## Shade

`Shade` is the shadow on the bench. Liquid in a round glass works like a lens, so the shadow has a bright, coloured patch in it. It follows the beaker when you move it. A beaker on a stand, a tripod, a hotplate or a rack throws its shade there.

Equipment can have a shade too, with `new Shade(stand)`. On a laptop it took about 60 ms when it first appeared and 10 ms each time the piece turned, so do not spin equipment in every frame.

Its own `position.y` is the height of the bench. `beaker.dispose()` removes it as well.

## Colour

```ts
beaker.color.set("darkorange");
```

The colour is what you see when light goes straight through the widest part. The liquid is paler where it is thin and deeper where the path is long, as in a real glass. If a liquid looks too dark, start with a lighter colour.

Streams, drops and narrow stems are drawn stronger than their real thickness would make them. Otherwise you could hardly see a drop of pale liquid fall.

Water is the default colour, `#f4f7fc`.

## Marks

The print on the glass has a colour too. The blue is clear on a white or a dark page. In front of liquid it turns white or dark by itself, whichever is easier to read.

```ts
beaker.marks.set("white");
```

## Cloudy liquid

Chalk and rust in water hide what is behind them. A vessel becomes cloudy by itself when its `contents` hold a solid. Here limewater meets fizzy water, and chalk appears:

```ts
const lime = new Beaker();
lime.position.x = 0.12;
lime.contents = new Solution({ "Ca(OH)2": 0.015 }, 150).add(new Solution({ CO2: 0.03 }, 50));
scene.add(lime, new Shade(lime));
```

`lime.cloud` says how cloudy it is, from 0 to 1. [Build a titration](titration.md) explains `Solution`.

## Tone mapping

Tone mapping turns the light in the scene into colours for the screen.

```ts
renderer.toneMapping = NeutralToneMapping;
```

`NeutralToneMapping` keeps the colour of the liquid close to the one you set, so use it when the colour means something, as with an indicator. It needs Three.js 0.162 or newer.

```ts
renderer.toneMapping = ACESFilmicToneMapping;
```

`ACESFilmicToneMapping` looks more like film. It has more contrast and changes some colours.

## Backgrounds

**Light.** White or a very pale grey is the clearest for reading a level. The liquid takes its colour from the light behind it.

```ts
renderer.setClearColor("white");
```

**Dark.** The edges of the glass shine, and the liquid gets darker because there is less light behind it. Choose brighter colours for the liquids here.

```ts
scene.background = new Color("#10131a");
```

**The page behind.** Make the renderer with `new WebGLRenderer({ alpha: true })` and set no background. The glass then stands on your web page. The canvas cannot see the page, so the liquid is drawn as if a light stood behind it.

## Things to know

- Glass bends the environment, but not the objects in your scene. A ruler behind a beaker is coloured by the liquid and stays straight.
- A test tube can stand in a beaker of water, and you see what is in it. With a logarithmic or reversed depth buffer, add `tube.renderOrder = -1`. Otherwise the water hides it.
- `Shade` treats every vessel as round and upright. Under a tipped flask it is a likeness.
- It uses no transmission pass. That is the usual way to make glass in Three.js, and it draws every solid object a second time in each frame.
