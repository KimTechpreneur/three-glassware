declare const HEAT: number, STIR: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  Beaker, Hotplate, Shade,
} from "three-glassware";

const plate = new Hotplate();
const beaker = new Beaker();
beaker.volume = 150; // mL
beaker.color.set("COLOUR");
plate.hold(beaker);
plate.heat = HEAT; // from 0 to 1
plate.stir = STIR; // from 0 to 1
scene.add(plate, new Shade(plate));

// In every frame
plate.update(seconds);
