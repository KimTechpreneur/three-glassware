declare const SIZE: 250, VOLUME: number, OPEN: number, LIFT: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  ConicalFlask, Pour, SeparatingFunnel,
} from "three-glassware";

const funnel = new SeparatingFunnel(SIZE);
funnel.volume = VOLUME; // mL
funnel.color.set("COLOUR");
funnel.open = OPEN; // from 0 to 1
funnel.position.y = LIFT; // above the flask

const flask = new ConicalFlask();
const pour = new Pour(funnel, flask);
scene.add(funnel, flask, pour);

// In every frame
pour.update(seconds);
