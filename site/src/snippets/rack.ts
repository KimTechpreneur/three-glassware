declare const TUBES: number, scene: import("three").Scene;
// ---cut---
import {
  Shade, TestTube, TestTubeRack,
} from "three-glassware";

const rack = new TestTubeRack();
for (let place = 0; place < TUBES; place++) {
  const tube = new TestTube();
  tube.volume = 3 * (place + 1); // mL
  tube.color.set("COLOUR");
  rack.hold(tube, place);
}
scene.add(rack, new Shade(rack));
