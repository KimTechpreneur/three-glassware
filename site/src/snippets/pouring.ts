declare const VOLUME: number, TILT: number, COLOUR: string, scene: import("three").Scene, renderer: import("three").WebGLRenderer, camera: import("three").Camera;
// ---cut---
import { Timer, Vector3 } from "three";
import { Beaker, ConicalFlask, Pour } from "three-glassware";

const beaker = new Beaker(), flask = new ConicalFlask();
beaker.volume = VOLUME; // mL
beaker.color.set(COLOUR);
beaker.tip(TILT, new Vector3(0.006, 0.176, 0));

const pour = new Pour(beaker, flask), timer = new Timer();
scene.add(beaker, flask, pour);

renderer.setAnimationLoop((now) => {
  timer.update(now);
  pour.update(timer.getDelta());
  renderer.render(scene, camera);
});
