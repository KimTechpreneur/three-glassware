declare const SIZE: 250, VOLUME: number, CLOSED: boolean, TILT: number, scene: import("three").Scene;
// ---cut---
import { ReagentBottle } from "three-glassware";

const bottle = new ReagentBottle(SIZE);
bottle.volume = VOLUME; // mL
bottle.color.set("COLOUR");
bottle.closed = CLOSED;
bottle.rotation.z = TILT;
scene.add(bottle);
