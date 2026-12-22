import { Color, NeutralToneMapping, WebGLRenderer, type Texture } from "three";
import type { Act } from "./act.ts";
import { studio } from "./studio.ts";

interface View { element: HTMLElement; create: () => Promise<Act>; act?: Act; near: boolean }

/** Frames slower than this, in seconds, mean the picture is too sharp for the device. */
const SLOW = 1 / 40;

const themeOf = (element: Element) => element.closest<HTMLElement>("[data-theme]")!.dataset.theme!;

/** One canvas for the whole page. It draws each act inside its own element, and only while that element is on screen. */
export class Stage {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly views = new Map<Element, View>();
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly watcher: IntersectionObserver;
  /** The studio of each theme, made when something first stands in it. */
  private readonly studios: Record<string, Texture> = {};
  private ratio = Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.5 : 2);
  private slowFrames = 0;
  private last = 0;
  private request = 0;
  private moving = false;

  /** Throws when the browser has no WebGL. */
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.autoClear = false;
    this.watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) this.approach(target, isIntersecting);
    }, { rootMargin: "25% 0px" });

    new ResizeObserver(() => this.resize()).observe(canvas);
    // Opened answers, changed tabs and late fonts move the views without a scroll.
    new ResizeObserver(this.wake).observe(document.body);
    new MutationObserver(() => this.eachAct(this.light)).observe(document.documentElement, { attributeFilter: ["data-theme"] });
    addEventListener("scroll", this.wake, { passive: true });
    this.calm.addEventListener("change", () => this.eachAct(({ act }) => act.hold(this.calm.matches)));
    canvas.addEventListener("webglcontextlost", () => {
      for (const { element } of this.views.values()) delete element.dataset.live;
    });
    canvas.addEventListener("webglcontextrestored", this.wake);
  }

  /** Plays an act inside `element`. `create` makes it once the element comes near. Returns how to stop it. */
  show(element: HTMLElement, create: () => Promise<Act>) {
    this.views.set(element, { element, create, near: false });
    this.watcher.observe(element);
    return () => {
      this.watcher.unobserve(element);
      this.views.get(element)?.act?.dispose();
      this.views.delete(element);
      this.wake();
    };
  }

  private async approach(element: Element, near: boolean) {
    const view = this.views.get(element);
    if (!view) return;
    const first = near && !view.near && !view.act;
    view.near = near;
    if (first) {
      const act = await view.create();
      // It may have left the page in the meantime.
      if (!this.views.has(element)) return act.dispose();
      view.act = act;
      this.light({ element: view.element, act });
      act.addEventListener("wake", this.wake);
      if (this.calm.matches) act.hold(true);
    }
    this.wake();
  }

  private eachAct(change: (view: { element: HTMLElement; act: Act }) => void) {
    for (const { element, act } of this.views.values()) if (act) change({ element, act });
    this.wake();
  }

  private readonly light = ({ element, act }: { element: HTMLElement; act: Act }) => {
    const theme = themeOf(element), dark = theme === "dark";
    act.light(this.studios[theme] ??= studio(this.renderer, dark), dark);
  };

  private resize() {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
    // A new size empties the canvas, so fill it before the page is painted.
    this.draw();
  }

  private readonly wake = () => {
    this.request ||= requestAnimationFrame(this.frame);
  };

  private readonly frame = (now: number) => {
    // After a rest the time since the last frame means nothing.
    const seconds = this.moving ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    this.request = 0;
    this.moving = false;
    for (const { act, near } of this.views.values()) if (act && near) this.moving = act.update(seconds) || this.moving;
    this.draw();
    if (!this.moving) return;
    this.keepPace(seconds);
    this.wake();
  };

  /** Glass needs a real background to tint, so the canvas is never see through. The style sheet gives the colour in `--stage`. */
  private draw() {
    const { renderer, canvas } = this, tall = canvas.clientHeight;
    const colour = (element: HTMLElement) => getComputedStyle(element).getPropertyValue("--stage"), behind = colour(document.documentElement);
    // The canvas moves with the page and catches up here, so the glass never slides against its card.
    canvas.style.transform = `translateY(${scrollY}px)`;
    renderer.setScissorTest(false);
    renderer.setClearColor(new Color(behind));
    renderer.clear();
    renderer.setScissorTest(true);
    for (const { element, act, near } of this.views.values()) {
      if (!act || !near) continue;
      const box = element.getBoundingClientRect(), crop = (element.closest("[data-crop]") ?? element).getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= tall || !crop.width) continue;
      const own = colour(element);
      renderer.setViewport(box.left, tall - box.bottom, box.width, box.height);
      renderer.setScissor(crop.left, tall - crop.bottom, crop.width, crop.height);
      renderer.setClearColor(new Color(own));
      // On the bare page the glass stands in front of whatever is there already.
      renderer.clear(own !== behind);
      act.frame(box.width, box.height);
      renderer.render(act.scene, act.camera);
      act.dispatchEvent({ type: "frame" });
      element.dataset.live = "";
    }
  }

  /** Draws fewer pixels when the device cannot keep up. */
  private keepPace(seconds: number) {
    this.slowFrames = Math.max(0, this.slowFrames + (seconds > SLOW ? 1 : -1));
    if (this.slowFrames < 30 || this.ratio <= 1) return;
    this.slowFrames = 0;
    this.ratio = Math.max(1, this.ratio * 0.8);
    this.resize();
  }
}
