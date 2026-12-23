declare const VOLUME: number, TILT: number, scene: import("three").Scene, renderer: import("three").WebGLRenderer, camera: import("three").Camera;
// ---cut---
import { Timer, Vector3 } from "three";
import {
  Beaker, ConicalFlask, Pour, Shade, studio,
} from "three-glassware";

const beaker = new Beaker();
beaker.volume = VOLUME; // mL
beaker.color.set("COLOUR");
beaker.tip(TILT, new Vector3(0.012, 0.16, 0));

const flask = new ConicalFlask();
const pour = new Pour(beaker, flask);
const timer = new Timer();
scene.environment = studio(renderer);
scene.add(beaker, flask, pour, new Shade(flask));

renderer.setAnimationLoop((now) => {
  timer.update(now);
  pour.update(timer.getDelta());
  renderer.render(scene, camera);
});
