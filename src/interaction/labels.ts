import { Quaternion, Vector3 } from "three";
import { Burette } from "../burette.ts";
import { TipVessel } from "../tip-vessel.ts";
import type { Vessel } from "../vessel.ts";
import type { Room } from "./carry.ts";
import type { Hands } from "./hands.ts";
import { Outline } from "./outline.ts";
import { fixed, turnOf } from "./tap.ts";

const HELP = "Glassware. Tab goes to the next item. Enter picks it up or puts it down. Arrow keys move it, tip it when it is over another one, and turn a tap.";
const ARROWS: Record<string, [right: number, up: number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
/** Seconds between two readings while something pours. */
const PAUSE = 2.5;

function make(tag: string, style: string, attributes: Record<string, string>) {
  const element = document.createElement(tag);
  element.style.cssText = `position:absolute;${style}`;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

/** Writes to the page only when something changed. */
function set(element: HTMLElement, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

const measure = (cm3: number) => `${cm3.toFixed(cm3 < 10 ? 1 : 0)} mL`;
/** Below the last mark there is nothing to read. */
const read = ({ reading, size }: Burette) => (reading > size + 0.05 ? `reads below ${size} mL` : `reads ${reading.toFixed(1)} mL`);
const amount = (vessel: Vessel) =>
  (vessel instanceof Burette ? read(vessel) : `${vessel.volume.toFixed(vessel instanceof TipVessel ? 1 : 0)} mL`);

/** Buttons over the canvas, one on each vessel, that take the keyboard and tell a screen reader what is happening. */
export class Labels {
  private readonly hands: Hands;
  private readonly layer = make("div", "contain:strict;pointer-events:none", { role: "application", "aria-label": HELP });
  private readonly speech = make("div", "clip-path:inset(50%)", { "aria-live": "polite" });
  private readonly buttons = new Map<Vessel, HTMLElement>();
  /** What the page last said about each vessel. */
  private readonly told = new Map<Vessel, string>();
  /** The vessel that fills while something pours, and the time since it was last read out. */
  private filling?: Vessel;
  private quiet = 0;
  /** The arrow key that brought a vessel over another one is still down, and must not carry it past. */
  private arrived = false;

  constructor(hands: Hands) {
    this.hands = hands;
    this.layer.append(this.speech);
    this.layer.addEventListener("keydown", (event) => this.key(event));
    this.layer.addEventListener("keyup", () => { this.arrived = false; });
    const carried = (say: (vessel: Vessel) => string) => ({ vessel }: { vessel: Vessel }) => {
      if (!(vessel instanceof TipVessel)) this.say(say(vessel));
    };
    hands.addEventListener("grab", carried((vessel) => `${this.name(vessel)}, ${amount(vessel)}, picked up`));
    hands.addEventListener("release", carried((vessel) => `${this.name(vessel)} put down`));
    hands.addEventListener("aim", ({ vessel, below }) => {
      this.arrived = true;
      this.say(`${this.name(vessel)} over ${this.name(below)}. Arrow up pours`);
    });
    hands.addEventListener("pourstart", ({ pour: { from }, to }) => {
      if (fixed(from)) return;
      this.filling = to;
      this.say(`${this.name(from)}, ${amount(from)}, ${to ? `pouring into ${this.name(to)}` : "running on to the bench"}`);
    });
    hands.addEventListener("pourend", ({ pour: { from }, to, volume, spilled }) => {
      if (fixed(from)) return;
      this.filling = undefined;
      this.say([`Poured ${measure(volume)}`, ...(spilled > 0.05 ? [`${measure(spilled)} spilled`] : []), ...(to ? [`${this.name(to)}, ${amount(to)}`] : [])].join(". "));
    });
  }

  update(seconds: number, { vessels: all, right }: Room) {
    const vessels = all.filter((vessel) => !fixed(vessel)), { layer, hands: { canvas, focused } } = this;
    if (layer.previousSibling !== canvas) canvas.after(layer);
    for (const [side, value] of [["left", canvas.offsetLeft], ["top", canvas.offsetTop], ["width", canvas.offsetWidth], ["height", canvas.offsetHeight]] as const) {
      layer.style[side] = `${value}px`;
    }
    for (const [vessel, button] of this.buttons) {
      if (vessels.includes(vessel)) continue;
      button.remove();
      this.buttons.delete(vessel);
      this.told.delete(vessel);
    }
    for (const vessel of vessels) this.describe(vessel, this.buttons.get(vessel) ?? this.add(vessel), right);
    this.quiet += seconds;
    if (focused && this.filling && this.quiet > PAUSE) this.say(`${this.name(this.filling)}, ${amount(this.filling)}`);
  }

  dispose() {
    this.layer.remove();
  }

  private name(vessel: Vessel) { return vessel.name || `Vessel ${this.hands.vessels.indexOf(vessel) + 1}`; }

  private say(words: string) {
    this.speech.textContent = words;
    this.quiet = 0;
  }

  private add(vessel: Vessel) {
    const button = make("button", "padding:0;border:0;border-radius:8px;background:none;outline-offset:4px", { type: "button" });
    button.style.outlineColor = `#${this.hands.accent.getHexString()}`;
    button.onclick = () => this.hands.toggle(vessel);
    button.onfocus = () => { this.hands.focused = vessel; };
    button.onblur = () => {
      this.hands.focused = undefined;
      if (this.hands.byKeys(vessel)) this.hands.release(vessel);
    };
    if (vessel instanceof TipVessel) button.role = "slider";
    this.layer.append(button);
    this.buttons.set(vessel, button);
    return button;
  }

  /** Puts a button on its vessel and tells its state. */
  private describe(vessel: Vessel, button: HTMLElement, right: Vector3) {
    const { camera } = this.hands, { top, bottom, width } = new Outline(vessel), base = vessel.getWorldPosition(new Vector3());
    const axis = new Vector3(0, 1, 0), forward = right.clone().cross(axis), across = axis.applyQuaternion(vessel.getWorldQuaternion(new Quaternion())).clone().cross(forward);
    const corners = [-1, 1].flatMap((side) => [top, bottom].map((height) =>
      base.clone().addScaledVector(across, side * width).addScaledVector(axis, height).project(camera)));
    const [xs, ys] = [corners.map(({ x }) => 50 + 50 * x), corners.map(({ y }) => 50 - 50 * y)], percent = (value: number) => `${value.toFixed(1)}%`;
    const [left, upper] = [Math.min(...xs), Math.min(...ys)];
    Object.assign(button.style, { left: percent(left), top: percent(upper), width: percent(Math.max(...xs) - left), height: percent(Math.max(...ys) - upper) });
    const more = this.hands.describe?.(vessel) ?? "", told = this.told.get(vessel);
    set(button, "aria-label", [this.name(vessel), amount(vessel), more].filter(Boolean).join(", "));
    if (more && told !== undefined && told !== more) this.say(`${this.name(vessel)}, ${more}`);
    this.told.set(vessel, more);
    if (vessel instanceof TipVessel) {
      const share = Math.round(turnOf(vessel) * 100);
      set(button, "aria-valuenow", String(share));
      set(button, "aria-valuetext", share ? `${share}% open` : "closed");
    } else set(button, "aria-pressed", String(this.hands.byKeys(vessel)));
  }

  private key(event: KeyboardEvent) {
    const { focused } = this.hands, step = ARROWS[event.key], drop = event.key === "Escape" && !!focused && this.hands.byKeys(focused);
    if (!focused || !(step || drop)) return;
    // The page must not scroll or close anything, and camera controls must not turn.
    event.preventDefault();
    event.stopPropagation();
    if (drop) this.hands.release(focused);
    else if (!(this.arrived && event.repeat)) this.hands.nudge(focused, ...step);
  }
}
