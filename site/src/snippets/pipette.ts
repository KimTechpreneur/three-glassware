declare const VOLUME: number, OPEN: number, COLOUR: string, scene: import("three").Scene;
// ---cut---
import { Pipette } from "three-glassware";

const pipette = new Pipette();
pipette.volume = VOLUME; // mL
pipette.color.set(COLOUR);
pipette.open = OPEN; // the filler, from 0 to 1
scene.add(pipette);
