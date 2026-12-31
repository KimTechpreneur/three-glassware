import type { Object3D } from "three";
import {
  Beaker, Bubbles, BunsenBurner, Burette, Dropper, Flame, Hotplate, Plume, Pour, Precipitate, RoundBottomFlask, Shade, Solution, Stand, Steam, TestTube, TestTubeRack,
  Tripod, type Vessel,
} from "three-glassware";
import type { ExtraName } from "@/content/extras.ts";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";
import { Wall } from "../wall.ts";

/** Where the camera stands, in radians. */
const YAW = 0.3, PITCH = 0.16;

/** How a piece is shown. */
interface Setting {
  parts: Object3D[];
  /** What throws a shadow on the bench. */
  shades: ConstructorParameters<typeof Shade>[0][];
  /** What takes the colour that the visitor chose. */
  tinted?: Vessel[];
  /** What moves by itself. */
  moves?: { update(seconds: number): void; calm?: boolean }[];
  /** Dials by their label. */
  turn: Record<string, (value: number) => void>;
  restart?: () => void;
  /** Whether there is nothing left to let out. */
  spent?: () => boolean;
  /** Height of the picture and of its middle, in metres. */
  height: number;
  y: number;
  /** Width that has to fit, for pieces that are wider than tall. */
  width?: number;
  /** Seconds that have gone by when it first shows. */
  warm?: number;
}

const beakerOf = (volume: number) => {
  const beaker = new Beaker();
  beaker.volume = volume;
  return beaker;
};

/** A burner with its flame. `roof` is the height of what it heats. */
function fire(roof = Infinity) {
  const burner = new BunsenBurner(), flame = new Flame();
  flame.position.copy(burner.flame);
  flame.air = 0.6;
  flame.roof = roof - flame.position.y;
  return { burner, flame, gas: (value: number) => { burner.gas = flame.gas = value; } };
}

const SETTINGS: Record<ExtraName, () => Setting | Promise<Setting>> = {
  Stand() {
    const stand = new Stand(), flask = new RoundBottomFlask(), clamp = stand.hold(flask, 0), grip = clamp.position.y;
    flask.volume = 150;
    return { parts: [stand], shades: [stand, flask], tinted: [flask], turn: { Height: (value) => { clamp.position.y = grip + value; } }, height: 0.46, y: 0.19 };
  },
  async TestTubeRack() {
    const rack = new TestTubeRack(), tubes = await inTurn(...Array.from({ length: 6 }, () => () => new TestTube()));
    tubes.forEach((tube, place) => {
      tube.volume = 3 * (place + 1);
      rack.hold(tube, place);
    });
    return {
      parts: [rack], shades: [rack], tinted: tubes, height: 0.25, width: 0.36, y: 0.09,
      turn: { Tubes: (value) => tubes.forEach((tube, place) => { tube.visible = place < value; }) },
    };
  },
  Tripod() {
    const tripod = new Tripod(), beaker = beakerOf(150), { burner, flame, gas } = fire(tripod.top);
    tripod.hold(beaker);
    return { parts: [tripod, burner, flame], shades: [tripod, burner], tinted: [beaker], moves: [flame], turn: { Gas: gas }, height: 0.4, y: 0.16 };
  },
  BunsenBurner() {
    const { burner, flame, gas } = fire();
    return { parts: [burner, flame], shades: [burner], moves: [flame], turn: { Gas: gas }, height: 0.33, y: 0.135 };
  },
  Hotplate() {
    const plate = new Hotplate(), beaker = beakerOf(150);
    plate.hold(beaker);
    return {
      parts: [plate], shades: [plate, beaker], tinted: [beaker], moves: [plate], height: 0.29, width: 0.4, y: 0.09,
      turn: { Heat: (value) => { plate.heat = value; }, Stir: (value) => { plate.stir = value; } },
    };
  },
  Bubbles() {
    const beaker = beakerOf(170), bubbles = new Bubbles(beaker);
    return { parts: [beaker, bubbles], shades: [beaker], tinted: [beaker], moves: [bubbles], turn: { Rate: (value) => { bubbles.rate = value; } }, height: 0.13, y: 0.047, warm: 3 };
  },
  Steam() {
    const beaker = beakerOf(170), steam = new Steam(beaker);
    return { parts: [beaker, steam], shades: [beaker], tinted: [beaker], moves: [steam], turn: { Rate: (value) => { steam.rate = value; } }, height: 0.24, y: 0.1, warm: 4 };
  },
  Flame() {
    const { burner, flame, gas } = fire();
    return { parts: [burner, flame], shades: [burner], moves: [flame], turn: { Gas: gas, Air: (value) => { flame.air = value; } }, height: 0.19, y: 0.2 };
  },
  Plume() {
    const water = new Beaker(), dropper = new Dropper(), pour = new Pour(dropper, water), clear = water.color.clone();
    const restart = () => {
      water.volume = 170;
      water.color.copy(clear);
      dropper.volume = 1.5;
      pour.reset();
    };
    restart();
    dropper.position.y = 0.11;
    const plume = new Plume(water, dropper.color);
    return {
      parts: [water, dropper, pour, plume], shades: [water], tinted: [dropper], moves: [pour, plume], restart, spent: () => dropper.volume < 0.01,
      turn: { Squeeze: (value) => { dropper.open = value; } }, height: 0.19, y: 0.075, warm: 4,
    };
  },
  Precipitate() {
    const silver = new Beaker(), salt = new Burette(), pour = new Pour(salt, silver);
    const restart = () => {
      silver.contents = new Solution({ AgNO3: 0.1 }, 100);
      salt.contents = new Solution({ NaCl: 0.1 }, 50);
      pour.reset();
    };
    restart();
    salt.position.y = 0.11;
    const solid = new Precipitate(silver);
    return {
      parts: [silver, salt, pour, solid], shades: [silver], moves: [pour, solid], restart, spent: () => salt.volume < 0.01,
      turn: { Tap: (value) => { salt.open = value; } }, height: 0.19, y: 0.075, warm: 6,
    };
  },
};

/** A piece of equipment or an effect, with what it is used for. */
export class Showing extends Act {
  private readonly setting: Setting;
  private running = false;
  /** Seconds to go ahead by once it has its colour. */
  private ahead: number;

  /** `values` are those of the dials. `lamp` puts a lit wall behind it, and `room` leaves more space round it. */
  static async make(name: ExtraName, values: Record<string, number>, lamp = false, room = 1) {
    return new Showing(await SETTINGS[name](), values, lamp, room);
  }

  private constructor(setting: Setting, values: Record<string, number>, lamp: boolean, room: number) {
    super();
    const { parts, shades, y, width = 0, warm = 1 } = setting, height = setting.height * room;
    this.setting = setting;
    this.ahead = warm;
    // For people who ask for less motion the act holds everything still, so effects need no slow pace of their own.
    for (const part of this.moves) part.calm = false;
    this.scene.add(new Bench(Math.max(0.42, height * 2), ...shades), ...parts);
    if (lamp) this.scene.add(new Wall().behind(y, height, YAW, PITCH));
    this.cut({ y, height, width: width * room, yaw: YAW, pitch: PITCH });
    for (const [label, value] of Object.entries(values)) this.turn(label, value);
  }

  private get moves() { return this.setting.moves ?? []; }

  /** Lets it move by itself. */
  set playing(on: boolean) {
    if (on && this.setting.spent?.()) this.restart();
    this.running = on;
    this.wake();
  }

  turn(label: string, value: number) {
    this.setting.turn[label](value);
    if (this.calm) this.skip(2);
    this.wake();
  }

  /** Starts again with fresh liquid. */
  restart() {
    this.setting.restart?.();
    this.wake();
  }

  set colour(colour: string) {
    for (const vessel of this.setting.tinted ?? []) vessel.color.set(colour);
    this.skip(this.ahead);
    this.ahead = 0;
    this.wake();
  }

  protected play(seconds: number) {
    if (!this.running || this.calm) return false;
    for (const part of this.moves) part.update(seconds);
    return this.moves.length > 0;
  }

  /** Goes ahead by so many seconds at once. */
  private skip(seconds: number) {
    this.scene.updateMatrixWorld(true);
    for (let i = 0; i < seconds * 20; i++) for (const part of this.moves) part.update(0.05);
  }
}
