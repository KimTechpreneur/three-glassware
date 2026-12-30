declare const OPEN: number, seconds: number, scene: import("three").Scene;
// ---cut---
import {
  Beaker, Burette, Pour, Precipitate, Solution,
} from "three-glassware";

const silver = new Beaker();
silver.contents =
  new Solution({ AgNO3: 0.1 }, 100); // mol/L, mL
const salt = new Burette();
salt.contents = new Solution({ NaCl: 0.1 }, 50);
salt.position.y = 0.11;
salt.open = OPEN; // from 0 to 1

const pour = new Pour(salt, silver);
const solid = new Precipitate(silver);
scene.add(silver, salt, pour, solid);

// In every frame
pour.update(seconds);
solid.update(seconds);
