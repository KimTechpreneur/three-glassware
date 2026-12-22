declare const READING: number, OPEN: number, COLOUR: string, scene: import("three").Scene;
// ---cut---
import { Burette } from "three-glassware";

const burette = new Burette();
burette.reading = READING; // mL let out since 0
burette.color.set(COLOUR);
burette.open = OPEN; // the tap, from 0 to 1
scene.add(burette);
