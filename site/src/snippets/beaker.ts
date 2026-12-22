declare const VOLUME: number, TILT: number, scene: import("three").Scene;
// ---cut---
import { Beaker } from "three-glassware";

const beaker = new Beaker();
beaker.volume = VOLUME; // mL
beaker.color.set("COLOUR");
beaker.rotation.z = TILT;
scene.add(beaker);
