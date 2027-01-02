import { Color, EventDispatcher, MathUtils, PerspectiveCamera, Scene, Vector3, type Object3D, type Texture } from "three";
import { Spring } from "./spring.ts";

/** What the camera sees: a box of `width` by `height` metres round a middle, from angles in radians, and how strong the light is. */
interface Shot { x: number; y: number; z: number; width: number; height: number; yaw: number; pitch: number; light: number }

const FIRST: Shot = { x: 0, y: 0, z: 0, width: 0.02, height: 0.2, yaw: 0.12, pitch: 0.1, light: 1 };
/** Print on glass, and what lights up under a hand, for a light and for a dark page. */
const COLOURS = {
  marks: { light: new Color("#0b1640"), dark: new Color("#f2f7f5") },
  accent: { light: new Color("#4d7d75"), dark: new Color("#bfe6dc") },
};
/** A long lens, so tall glass does not lean. In radians. */
export const LENS = (16 * Math.PI) / 180;

/** A scene that the stage plays inside one element of the page. */
export abstract class Act extends EventDispatcher<{ frame: object; wake: object }> {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(16, 1, 0.01, 30);
  /** Gets a part of the scene ready to draw, so that nothing new holds up a frame. The stage sets it. */
  prepare?: (part: Object3D) => Promise<void>;
  /** Waits until nobody scrolls, for work that would hold up the page. The stage sets it too. */
  settled?: () => Promise<void>;
  /** Whether it moves with the page, and so on every scroll. */
  readonly follows: boolean = false;
  /** Whether its light falls behind other views just now. */
  get floods() { return false; }
  /** True while nothing may move by itself. */
  protected calm = false;
  protected readonly shot = Object.fromEntries(Object.entries(FIRST).map(([key, value]) => [key, new Spring(value, 5)])) as Record<keyof Shot, Spring>;
  private dark = false;
  private readonly glance = { yaw: new Spring(0, 7), pitch: new Spring(0, 7) };

  /** Moves the items on and says whether they want another frame. */
  protected abstract play(seconds: number): boolean;

  /** Takes the pose for still pictures. */
  protected rest() {}

  /** Holds everything still, for people who turned motion off, or lets it play. */
  hold(calm: boolean) {
    this.calm = calm;
    if (calm) this.rest();
    this.wake();
  }

  /** Puts the act in a studio, with the look of a light or a dark page. */
  light(studio: Texture, dark: boolean) {
    this.scene.environment = studio;
    this.dark = dark;
    // Equipment holds glass, so not everything is a child of the scene.
    this.scene.traverse((part) => {
      if ("dark" in part) part.dark = dark;
      for (const [name, { light, dark: pale }] of Object.entries(COLOURS)) if (name in part) (part[name as keyof typeof part] as Color).copy(dark ? pale : light);
    });
  }

  /** Takes everything off the stage. */
  protected empty() {
    for (const part of [...this.scene.children]) (part as { dispose?: () => void }).dispose?.();
    this.scene.clear();
  }

  /** Ends every glide at once. */
  protected settle() {
    for (const spring of Object.values(this.shot)) spring.jump(spring.goal);
  }

  /** Glides the camera and the light to a new shot. */
  direct(shot: Partial<Shot>) {
    for (const [key, value] of Object.entries(shot)) this.shot[key as keyof Shot].goal = value;
    this.wake();
  }

  /** Goes to a new shot at once. */
  cut(shot: Partial<Shot>) {
    this.direct(shot);
    this.settle();
  }

  /** Looks round the items, on top of the shot. */
  look(yaw: number, pitch: number) {
    this.glance.yaw.goal = yaw;
    this.glance.pitch.goal = pitch;
    this.wake();
  }

  /** Where `look` is heading. */
  get looking() { return { yaw: this.glance.yaw.goal, pitch: this.glance.pitch.goal }; }

  /** Asks the stage for a new frame. */
  wake() {
    this.dispatchEvent({ type: "wake" });
  }

  dispose() {
    this.empty();
  }

  update(seconds: number) {
    const gliding = [...Object.values(this.shot), ...Object.values(this.glance)].filter((spring) => spring.step(seconds)).length > 0;
    return this.play(seconds) || gliding;
  }

  /** Points the camera for a view of this many pixels. */
  frame(width: number, height: number) {
    const { shot, glance, camera } = this, aspect = width / height;
    const tall = Math.max(shot.height.value, shot.width.value / aspect), away = tall / 2 / Math.tan(LENS / 2);
    const pitch = MathUtils.clamp(shot.pitch.value + glance.pitch.value, 0, 1.4), middle = new Vector3(shot.x.value, shot.y.value, shot.z.value);
    camera.position.setFromSphericalCoords(away, Math.PI / 2 - pitch, shot.yaw.value + glance.yaw.value).add(middle);
    camera.lookAt(middle);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    this.scene.environmentIntensity = shot.light.value * (this.dark ? 0.95 : 1);
  }
}
