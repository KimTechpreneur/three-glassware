declare const scene: import("three").Scene;
// ---cut---
import { OpenVessel, type Profile } from "three-glassware";

// Radius and height of each corner, in metres.
const inside: Profile = [[0, 0.004], [0.03, 0.004], [0.012, 0.06], [0.02, 0.1]];
const wall: Profile = [[0, 0], [0.032, 0], [0.014, 0.06], [0.022, 0.102], [0.02, 0.1], [0.012, 0.06], [0.03, 0.004]];

const carafe = new OpenVessel(inside, wall);
carafe.volume = 60; // mL
scene.add(carafe);
