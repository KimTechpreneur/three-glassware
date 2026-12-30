declare const GAS: number, AIR: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  BunsenBurner, Flame, Shade,
} from "three-glassware";

const burner = new BunsenBurner();
const flame = new Flame();
burner.gas = flame.gas = GAS; // from 0 to 1
flame.air = AIR; // from 0 to 1
flame.position.copy(burner.flame);
scene.add(burner, flame, new Shade(burner));

// In every frame
flame.update(seconds);
