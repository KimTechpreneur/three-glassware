import { Color, Mesh, NeutralToneMapping, WebGLRenderer, type Object3D, type Texture } from "three";
import type { Room } from "@/content/rooms.ts";
import { nextFrame } from "@/lib/idle.ts";
import type { Act } from "./act.ts";

interface View {
  readonly element: HTMLElement;
  readonly create: () => Promise<Act>;
  /** Holds a copy of the act at rest. A view without one is always drawn. */
  readonly picture: HTMLCanvasElement | null;
  act?: Act;
  asked: boolean;
  near: boolean;
  awake: boolean;
  kept: boolean;
}

/** Frames slower than this, in seconds, mean the picture is too sharp for the device. */
const SLOW = 1 / 40;
/** Nothing new is made until the page has not been scrolled for this long, in milliseconds. A thumb rests longer between two swipes. */
const PAUSE = 150;
const THUMB = 500;
/** After this long, in milliseconds, work on new glass goes on in the next frame. */
const TURN = 30;

const colourOf = (element: HTMLElement) => getComputedStyle(element).getPropertyValue("--stage");
const isDark = (element: HTMLElement) => element.closest<HTMLElement>("[data-theme]")!.dataset.theme === "dark";

/**
 * One canvas for the whole page. It draws each act inside its own element, and only while that element is on screen.
 * An act that has come to rest leaves a copy in the page, so scrolling past it costs nothing.
 */
export class Stage {
  /** A window in a bar over the page. It shows the act that moves with the page, and nothing else that passes behind the bar. */
  window?: HTMLCanvasElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  /** In the order of the page, so that what comes later lies in front. */
  private views = new Map<Element, View>();
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly watcher: IntersectionObserver;
  private light: Texture;
  private ratio = Math.min(devicePixelRatio, 1.5);
  private slowFrames = 0;
  private last = 0;
  private request = 0;
  private moving = false;
  private pause = PAUSE;
  /** When the page has rested for long enough, on the clock of the page. */
  private rested = 0;
  /** Acts are made one after another, so a long shelf never holds up the page. */
  private queue: Promise<unknown> = Promise.resolve();

  /** Throws when the browser has no WebGL. */
  constructor(canvas: HTMLCanvasElement, light: Texture) {
    this.canvas = canvas;
    this.light = light;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.autoClear = false;
    // To ask for errors is to wait for the graphics card.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) this.approach(this.views.get(target)!, isIntersecting);
    }, { rootMargin: "25% 0px" });

    new ResizeObserver(() => this.resize()).observe(canvas);
    // Opened answers, changed tabs and late fonts move the views without a scroll.
    new ResizeObserver(() => this.next()).observe(document.body);
    new MutationObserver(() => this.wakeAll()).observe(document.documentElement, { attributeFilter: ["data-theme"] });
    new MutationObserver(() => this.relight()).observe(document.documentElement, { attributeFilter: ["data-room"] });
    if (document.documentElement.dataset.room !== "studio") void this.relight();
    addEventListener("touchstart", () => { this.pause = THUMB; }, { passive: true });
    for (const move of ["touchstart", "touchmove", "touchend", "scroll"]) addEventListener(move, () => { this.rested = performance.now() + this.pause; }, { passive: true });
    addEventListener("scroll", () => this.next(), { passive: true });
    this.calm.addEventListener("change", () => {
      for (const { act } of this.views.values()) act?.hold(this.calm.matches);
    });
    canvas.addEventListener("webglcontextlost", () => {
      for (const { element } of this.views.values()) delete element.dataset.live;
    });
    canvas.addEventListener("webglcontextrestored", () => this.relight());
  }

  /** Plays an act inside `element`. `create` makes it once the element comes near. Returns how to stop it. */
  show(element: HTMLElement, create: () => Promise<Act>) {
    const view: View = { element, create, picture: element.querySelector("canvas"), asked: false, near: false, awake: true, kept: false };
    view.picture?.addEventListener("contextrestored", () => this.wake(view));
    this.views.set(element, view);
    this.views = new Map([...this.views].sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1)));
    this.watcher.observe(element);
    return () => {
      this.watcher.unobserve(element);
      const act = this.views.get(element)?.act;
      this.views.delete(element);
      // Another view may still show it.
      if (![...this.views.values()].some((view) => view.act === act)) act?.dispose();
      this.next();
    };
  }

  private approach(view: View, near: boolean) {
    view.near = near;
    if (near && !view.asked) {
      view.asked = true;
      // When an act cannot load, its still picture stays.
      this.queue = this.queue.then(() => this.make(view)).catch(() => {});
    }
    this.next();
  }

  private async make(view: View) {
    await this.settled();
    view.asked = view.near;
    if (!view.near) return;
    const act = await view.create(), { width, height } = view.element.getBoundingClientRect();
    act.light(this.light, isDark(view.element));
    act.frame(width, height);
    act.prepare = (part) => this.prepare(act, part);
    act.settled = () => this.settled();
    await this.prepare(act, ...act.scene.children);
    // It may have left the page in the meantime.
    if (!this.views.has(view.element)) return act.dispose();
    view.act = act;
    act.addEventListener("wake", () => this.wake(view));
    if (this.calm.matches) act.hold(true);
    this.next();
    await nextFrame();
  }

  /** Waits until nobody scrolls, because making glass would hold up the page. The first act never waits, or the page would stay flat under a quick thumb. */
  private async settled() {
    const started = [...this.views.values()].some(({ act }) => act);
    while (started && performance.now() < this.rested) await new Promise((done) => setTimeout(done, this.rested - performance.now()));
  }

  /** Sends parts of an act to the graphics card, each in a frame of its own. It works on all their shaders at the same time. */
  private async prepare({ scene, camera }: Act, ...parts: Object3D[]) {
    const { renderer } = this, pieces: Object3D[] = [], compiled: Promise<unknown>[] = [];
    for (const part of parts) part.traverse((piece) => { if (piece instanceof Mesh) pieces.push(piece); });
    let start = -Infinity;
    for (const piece of pieces) {
      if (performance.now() - start > TURN) {
        await nextFrame();
        start = performance.now();
      }
      compiled.push(renderer.compileAsync(piece, camera, scene));
    }
    await Promise.all(compiled);
    for (const part of parts) {
      await this.settled();
      await nextFrame();
      const seen = scene.children.map((child) => child.visible);
      for (const child of scene.children) child.visible = child === part;
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 0, 0);
      renderer.render(scene, camera);
      scene.children.forEach((child, j) => { child.visible = seen[j]; });
      // Drawing empties the canvas, also when nothing of it shows.
      this.draw();
    }
  }

  private wake(view: View) {
    view.awake = true;
    view.kept = false;
    this.next();
  }

  /** Puts all glass in the room that the page asks for. */
  private async relight() {
    const { light } = await import("./rooms.ts"), next = await light(document.documentElement.dataset.room as Room, this.renderer);
    this.light.dispose();
    this.light = next;
    this.wakeAll();
  }

  private wakeAll() {
    for (const view of this.views.values()) this.wake(view);
  }

  private resize() {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
    for (const view of this.views.values()) view.kept = false;
    // A new size empties the canvas, so fill it before the page is painted.
    this.draw();
  }

  /** Asks for a frame. */
  private next() {
    this.request ||= requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number) {
    // After a rest the time since the last frame means nothing.
    const seconds = this.moving ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60, moved = new Map<Act, boolean>();
    this.last = now;
    this.request = 0;
    for (const view of this.views.values()) {
      const { act } = view;
      if (!act || !view.near || !(view.awake || act.follows)) continue;
      // Two views may show the same act.
      if (!moved.has(act)) moved.set(act, act.update(seconds));
      view.awake = moved.get(act)!;
    }
    this.moving = [...moved.values()].includes(true);
    this.draw();
    if (!this.moving) return;
    this.keepPace(seconds);
    this.next();
  }

  /** Glass needs a real background to tint, so the canvas is never see through. The style sheet gives the colour in `--stage`. */
  private draw() {
    const { renderer, canvas } = this, tall = canvas.clientHeight, wide = canvas.clientWidth, bar = this.window?.getBoundingClientRect(), painted = new Set<Element>(), views = [...this.views.values()];
    const flooded = views.some(({ act, near }) => near && act?.floods), page = new Color(colourOf(document.documentElement));
    // All reading comes before any writing, so the browser lays out the page once.
    const seen = views.flatMap((view) => {
      const { element, act, near, kept } = view;
      if (!act || !near || kept) return [];
      const pane = element.closest("[data-crop]") ?? element, box = element.getBoundingClientRect(), crop = pane.getBoundingClientRect();
      if (Math.min(box.bottom, crop.bottom) <= 0 || Math.max(box.top, crop.top) >= tall || !crop.width) return [];
      return { view, act, pane, box, crop, colour: new Color(colourOf(element)), dark: isDark(element) };
    });
    // The canvas moves with the page and catches up here, so the glass never slides against its card.
    canvas.style.transform = `translateY(${scrollY}px)`;
    renderer.setScissorTest(false);
    renderer.setClearColor(page);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const { view, act, pane, box, crop, colour, dark } of seen) {
      renderer.setViewport(box.left, tall - box.bottom, box.width, box.height);
      renderer.setScissor(crop.left, tall - crop.bottom, crop.width, crop.height);
      renderer.setClearColor(colour);
      // A pane covers what lies behind it once. On the bare page the glass stands in front of it.
      renderer.clear(pane !== view.element && !painted.has(pane));
      painted.add(pane);
      act.light(this.light, dark);
      act.frame(box.width, box.height);
      renderer.render(act.scene, act.camera);
      if (act.follows && bar?.width) this.pass(crop, bar);
      view.kept = !view.awake && !flooded && !!view.picture && box.top >= 0 && box.bottom <= tall && box.left >= 0 && box.right <= wide && box.width <= crop.width + 1;
      if (view.kept) view.kept = this.copy(view.picture!, box);
    }
    for (const { view: { element, kept }, act } of seen) {
      element.dataset.live = "";
      element.toggleAttribute("data-kept", kept);
      act.dispatchEvent({ type: "frame" });
    }
  }

  /** Copies the part of the canvas in `box` into the page, and says whether it could. */
  private copy(picture: HTMLCanvasElement, box: DOMRect) {
    const pen = picture.getContext("2d");
    if (!pen || pen.isContextLost()) return false;
    const { canvas, ratio } = this, bottom = Math.round((canvas.clientHeight - box.bottom) * ratio);
    picture.width = Math.round(box.width * ratio);
    picture.height = Math.round(box.height * ratio);
    pen.drawImage(canvas, -Math.round(box.left * ratio), bottom + picture.height - canvas.height);
    return true;
  }

  /** Copies what the window in the bar shows of `crop`. */
  private pass(crop: DOMRect, { left, top, width, height }: DOMRect) {
    const { canvas, ratio } = this, pane = this.window!, from = Math.max(top, crop.top), to = Math.min(top + height, crop.bottom);
    const start = Math.max(left, crop.left), end = Math.min(left + width, crop.right);
    const [x, y, wide, tall] = [start, from, end - start, to - from].map((length) => Math.round(length * ratio));
    if (wide <= 0 || tall <= 0) return;
    if (pane.width !== Math.round(width * ratio)) Object.assign(pane, { width: Math.round(width * ratio), height: Math.round(height * ratio) });
    pane.getContext("2d")?.drawImage(canvas, x, y, wide, tall, x - Math.round(left * ratio), y - Math.round(top * ratio), wide, tall);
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
