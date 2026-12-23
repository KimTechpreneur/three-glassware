declare const RATE: number, seconds: number, scene: import("three").Scene;
// ---cut---
import { Beaker, Bubbles } from "three-glassware";

const beaker = new Beaker();
beaker.volume = 170; // mL
beaker.color.set("COLOUR");
const bubbles = new Bubbles(beaker);
bubbles.rate = RATE; // from 0 to 1
scene.add(beaker, bubbles);

// In every frame
bubbles.update(seconds);
