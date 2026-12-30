declare const SQUEEZE: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  Beaker, Dropper, Plume, Pour,
} from "three-glassware";

const water = new Beaker();
water.volume = 170; // mL
const dropper = new Dropper();
dropper.volume = 1.5;
dropper.color.set("COLOUR");
dropper.position.y = 0.11;
dropper.open = SQUEEZE; // from 0 to 1

const pour = new Pour(dropper, water);
const plume = new Plume(water, dropper.color);
scene.add(water, dropper, pour, plume);

// In every frame
pour.update(seconds);
plume.update(seconds);
