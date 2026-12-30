declare const VOLUME: number, TILT: number, LEFT: number, HIGH: number, scene: import("three").Scene, renderer: import("three").WebGLRenderer, camera: import("three").Camera;
// ---cut---
import { Timer } from "three";
import {
  Beaker, ConicalFlask, Pour, Shade, studio,
} from "three-glassware";

const beaker = new Beaker();
beaker.volume = VOLUME; // mL
beaker.color.set("COLOUR");
beaker.position.set(LEFT, HIGH, 0);
beaker.rotation.z = TILT;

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
