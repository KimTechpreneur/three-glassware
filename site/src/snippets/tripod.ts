declare const GAS: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  Beaker, BunsenBurner, Flame, Tripod,
} from "three-glassware";

const tripod = new Tripod();
const beaker = new Beaker();
beaker.volume = 150; // mL
beaker.color.set("COLOUR");
tripod.hold(beaker);

const burner = new BunsenBurner();
const flame = new Flame();
burner.gas = flame.gas = GAS; // from 0 to 1
flame.air = 0.6;
flame.position.copy(burner.flame);
flame.roof = tripod.top - flame.position.y;
scene.add(tripod, burner, flame);

// In every frame
flame.update(seconds);
