declare const VOLUME: number, TILT: number, COLOUR: string, scene: import("three").Scene;
// ---cut---
import { ConicalFlask } from "three-glassware";

const flask = new ConicalFlask();
flask.volume = VOLUME; // mL
flask.color.set(COLOUR);
flask.rotation.z = TILT;
scene.add(flask);
