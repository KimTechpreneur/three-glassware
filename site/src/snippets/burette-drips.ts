declare const READING: number, OPEN: number, LIFT: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  Burette, ConicalFlask, Pour,
} from "three-glassware";

const burette = new Burette();
burette.reading = READING; // mL let out since 0
burette.color.set("COLOUR");
burette.open = OPEN; // the tap, from 0 to 1
burette.position.y = LIFT; // above the flask

const flask = new ConicalFlask();
const pour = new Pour(burette, flask);
scene.add(burette, flask, pour);

// In every frame
pour.update(seconds);
