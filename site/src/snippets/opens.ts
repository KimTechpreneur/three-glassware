declare const SIZE: 250, VOLUME: number, OPEN: number, scene: import("three").Scene;
// ---cut---
import { SeparatingFunnel } from "three-glassware";

const funnel = new SeparatingFunnel(SIZE);
funnel.volume = VOLUME; // mL
funnel.color.set("COLOUR");
funnel.open = OPEN; // from 0 to 1
scene.add(funnel);
