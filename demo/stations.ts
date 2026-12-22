import type { Object3D } from "three";
import { Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Pipette, Pour, type Vessel } from "../src/index.ts";
import { shadow, stand } from "./stand.ts";

export const COLOURS = { Water: "#f4f7fc", Red: "#c1121f", Blue: "#0b4f8a", Amber: "#e08a00", Green: "#1f7a4d" };

export interface Station {
  name: string;
  objects: Object3D[];
  /** What the camera frames, in metres, and its centre as [across, up]. */
  frame: { width: number; height: number; centre: [x: number, y: number] };
  /** The vessel that the colour buttons change. */
  source: Vessel;
  /** The slider runs from 0 to 1 and starts at `start`. */
  slider: { name: string; start: number; set(share: number): void };
  reading(): string;
  reset(): void;
  update?(seconds: number): void;
}

const cm3 = (volume: number, places = 0) => `${volume.toFixed(places)} cm³`;

function onBench(vessel: Vessel, width: number) {
  const ground = shadow(width);
  ground.position.copy(vessel.position).setY(0.0005);
  return [ground, vessel];
}

/** An item on its own, with a slider for how full it is. */
function filled(name: string, vessel: Vessel, height: number, most: number, colour: string): Station {
  return {
    name, source: vessel,
    objects: onBench(vessel, 0.13),
    frame: { width: height * 1.4, height: height * 1.6, centre: [0, height / 2] },
    slider: { name: "Volume", start: 0.6, set: (share) => { vessel.volume = share * most; } },
    reading: () => cm3(vessel.volume),
    reset: () => { vessel.color.set(colour); },
  };
}

function burette(): Station {
  const source = new Burette(), flask = new ConicalFlask(), pour = new Pour(source, flask);
  source.position.y = 0.165;
  return {
    name: "Burette", source,
    objects: [source, pour, ...onBench(flask, 0.13), stand(0.72, 0.52, 0.0077)],
    frame: { width: 0.3, height: 0.9, centre: [0.035, 0.385] },
    slider: { name: "Tap", start: 0.06, set: (share) => { source.open = share; } },
    reading: () => `${cm3(source.reading, 2)} on the scale`,
    reset: () => {
      source.reading = 0;
      source.color.set(COLOURS.Red);
      flask.volume = 20;
      flask.color.set(COLOURS.Water);
    },
    update: (seconds) => pour.update(seconds),
  };
}

function pipette(): Station {
  const source = new Pipette(), beaker = new Beaker(), pour = new Pour(source, beaker);
  source.position.y = 0.1;
  return {
    name: "Pipette", source,
    objects: [source, pour, ...onBench(beaker, 0.11), stand(0.5, 0.42, 0.0027)],
    frame: { width: 0.26, height: 0.68, centre: [0.035, 0.295] },
    slider: { name: "Release", start: 0, set: (share) => { source.open = share; } },
    reading: () => `${cm3(source.volume, 1)} left`,
    reset: () => {
      source.volume = 25;
      source.color.set(COLOURS.Green);
      beaker.volume = 40;
      beaker.color.set(COLOURS.Water);
    },
    update: (seconds) => pour.update(seconds),
  };
}

function pouring(): Station {
  const source = new Beaker(), flask = new ConicalFlask(), pour = new Pour(source, flask), lip = new Vector3(0.005, 0.175, 0);
  return {
    name: "Pour", source,
    objects: [source, pour, ...onBench(flask, 0.13)],
    frame: { width: 0.24, height: 0.32, centre: [0.035, 0.135] },
    slider: {
      name: "Tilt", start: 0.5,
      set: (share) => {
        source.rotation.z = share * 2;
        // Turn it about its lip, so the stream stays over the flask.
        source.position.sub(source.outlet).add(lip);
      },
    },
    reading: () => `${cm3(flask.volume)} in the flask`,
    reset: () => {
      source.volume = 150;
      source.color.set(COLOURS.Blue);
      flask.volume = 0;
    },
    update: (seconds) => pour.update(seconds),
  };
}

export const stations = [
  pouring(),
  filled("Beaker", new Beaker(), 0.083, 200, COLOURS.Amber),
  filled("Flask", new ConicalFlask(), 0.144, 150, COLOURS.Green),
  burette(),
  pipette(),
];
