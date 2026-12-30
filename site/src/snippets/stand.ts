declare const HEIGHT: number, scene: import("three").Scene;
// ---cut---
import {
  RoundBottomFlask, Shade, Stand,
} from "three-glassware";

const stand = new Stand();
const flask = new RoundBottomFlask();
flask.volume = 150; // mL
flask.color.set("COLOUR");
stand.hold(flask, HEIGHT); // in metres
scene.add(stand, new Shade(stand));
