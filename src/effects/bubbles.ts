import {
  DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, PlaneGeometry, Vector3, type IUniform,
} from "three";
import { ENVIRONMENT } from "../light.ts";
import type { Vessel } from "../vessel.ts";
import { Churn } from "./churn.ts";
import { VesselEffect, seeded } from "./effect.ts";
import { IN_LIQUID, shaded } from "./shader.ts";

/** The most bubbles and splashes that move at once, and the spots on the glass where bubbles form. */
const FREE = 460;
const SITES = 140;
const GRAVITY = 9.81;

/** A spot on the glass that makes one bubble after another. */
interface Site {
  at: Vector3;
  out: Vector3;
  /** The rate above which it works. */
  wakes: number;
  size: number;
  pace: number;
  grown: number;
}

interface Bubble { at: Vector3; speed: Vector3; radius: number; rise: number; phase: number; left: number }

const between = (low: number, high: number, share: number) => low + (high - low) * share;
const ramp = (low: number, high: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/** Metres per second at which a bubble of this radius rises in water. */
const riseSpeed = (radius: number) => 0.235 * (1 - Math.exp(-((radius / 0.0008) ** 1.25)));

const look = (uniforms: Record<string, IUniform>) => shaded("bubbles", uniforms, { metalness: 1, roughness: 0.12, transparent: true, depthWrite: false }, {
  head: `
    attribute vec4 aPlace, aShape;
    varying vec3 vOffset, vToward, vAxis, vLook;`,
  "#include <project_vertex>": `
    vec4 mvPosition = modelViewMatrix * vec4(aPlace.xyz, 1.0);
    vToward = isPerspectiveMatrix(projectionMatrix) ? normalize(mvPosition.xyz) : vec3(0.0, 0.0, -1.0);
    vec3 across = normalize(cross(vToward, vec3(0.0, 1.0, 0.0)));
    vOffset = (across * position.x + cross(across, vToward) * position.y) * 1.5;
    mvPosition.xyz += vOffset * abs(aPlace.w) * length(modelMatrix[1].xyz);
    gl_Position = projectionMatrix * mvPosition;
    vAxis = normalize(mat3(modelViewMatrix) * aShape.xyz);
    vLook = vec3(length(aShape.xyz), aShape.w, aPlace.w);`,
}, {
  head: `${ENVIRONMENT}
    varying vec3 vOffset, vToward, vAxis, vLook;`,
  "#include <normal_fragment_begin>": `
    // The bubble is a flattened ball, solved for each pixel, with a slow swell on big ones.
    vec3 axis = normalize(vAxis), ray = normalize(vToward);
    float thin = 1.0 / vLook.x - 1.0, wide = pow(vLook.x, -0.333);
    vec3 from = vOffset / wide;
    from += 0.16 * thin * sin(from.yzx * 3.3 + vLook.y * vec3(1.0, 1.7, 2.3));
    from += axis * dot(axis, from) * thin;
    vec3 along = ray + axis * dot(axis, ray) * thin;
    float a = dot(along, along), b = dot(from, along), depth = b * b - a * (dot(from, from) - 1.0);
    float cover = clamp(depth / max(fwidth(depth), 1e-5) + 0.5, 0.0, 1.0);
    if (cover <= 0.0) discard;
    vec3 normal = from - along * ((b + sqrt(max(depth, 0.0))) / a);
    normal = normalize(normal + axis * dot(axis, normal) * thin);
    vec3 nonPerturbedNormal = normal;`,
  "#include <opaque_fragment>": `
    // Light meets gas inside water, or water inside air for a splash.
    float inner = vLook.z > 0.0 ? 1.333 : 1.0, outer = vLook.z > 0.0 ? 1.0 : 1.333, eta = inner / outer;
    float cosIn = clamp(dot(normal, -ray), 0.0, 1.0), sinOut2 = eta * eta * (1.0 - cosIn * cosIn), mirror = 1.0;
    vec3 way = ray;
    if (sinOut2 < 1.0) {
      float cosOut = sqrt(1.0 - sinOut2);
      float s = (inner * cosIn - outer * cosOut) / (inner * cosIn + outer * cosOut);
      float p = (inner * cosOut - outer * cosIn) / (inner * cosOut + outer * cosIn);
      mirror = 0.5 * (s * s + p * p);
      vec3 within = refract(ray, normal, eta), far = normalize(normal - 2.0 * within * dot(normal, within));
      way = refract(within, -far, 1.0 / eta);
    }
    float bent = smoothstep(0.01, 0.3, 1.0 - dot(way, ray)) * (1.0 - mirror) * 0.75;
    float shine = dot(reflectedLight.directSpecular, vec3(0.333));
    diffuseColor.a = clamp(mirror + bent + shine, 0.0, 1.0) * cover;
    // Light from the side comes through the glass at a slant and weaker, so bubbles have a dark rim on a pale ground.
    vec3 back = reflect(ray, normal);
    outgoingLight = (environment(back, 0.15) * mirror * mix(1.0, 0.4, smoothstep(0.0, 0.7, 1.0 - dot(back, ray))) + environment(way, 0.25) * bent * 0.6) / max(mirror + bent, 0.001) + reflectedLight.directSpecular;
    #include <opaque_fragment>`,
});

const way = new Vector3();

/** Gas that forms on the glass, rises through the liquid and bursts at the surface. */
export class Bubbles extends VesselEffect {
  /** From 0, still, through a gentle fizz near 0.2, to a rolling boil at 1. */
  rate = 0;
  private readonly random: () => number;
  private readonly sites: Site[];
  private readonly spare = Array.from({ length: FREE }, (): Bubble => (
    { at: new Vector3(), speed: new Vector3(), radius: 0, rise: 0, phase: 0, left: 0 }));
  private readonly rising: Bubble[] = [];
  private readonly floating: Bubble[] = [];
  private readonly splashes: Bubble[] = [];
  private readonly churn: Churn;
  private steps = 0;
  private readonly shape: InstancedBufferGeometry;
  private readonly places: InstancedInterleavedBuffer;

  constructor(vessel: Vessel, seed = 1) {
    const shape = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2);
    const places = new InstancedInterleavedBuffer(new Float32Array((SITES + FREE) * 8), 8).setUsage(DynamicDrawUsage);
    shape.index = quad.index;
    shape.setAttribute("position", quad.attributes.position);
    shape.setAttribute("normal", quad.attributes.normal);
    shape.setAttribute("aPlace", new InterleavedBufferAttribute(places, 4, 0));
    shape.setAttribute("aShape", new InterleavedBufferAttribute(places, 4, 4));
    const uniforms: Record<string, IUniform> = {};
    super(vessel, shape, look(uniforms));
    Object.assign(uniforms, this.inside.uniforms);
    this.renderOrder = IN_LIQUID;
    this.churn = new Churn(uniforms);
    this.add(this.churn);
    this.shape = shape;
    this.places = places;
    this.random = seeded(seed);
    this.sites = this.scatter();
  }

  override update(seconds: number) {
    if (this.rate > 0 || this.visible) super.update(seconds);
  }

  protected step(dt: number) {
    const { rising, floating, splashes, sites, swell } = this;
    this.steps++;
    for (const site of sites) this.grow(site, swell, dt);
    for (let i = rising.length - 1; i >= 0; i--) if (this.climb(rising[i], dt)) move(rising, i, floating);
    for (let i = floating.length - 1; i >= 0; i--) if (this.float(floating[i], dt)) move(floating, i, this.spare);
    for (let i = splashes.length - 1; i >= 0; i--) if (this.fall(splashes[i], dt)) move(splashes, i, this.spare);
    if (this.steps % 4 === 0) this.jostle();
    this.churn.step(dt);
  }

  protected show(late: number) {
    const { array } = this.places, { face } = this.inside, { swell } = this;
    let slot = 0;
    const put = ({ x, y, z }: Vector3, along: Vector3, far: number, radius: number, axis: Vector3, thin: number, phase: number) => {
      array[slot++] = x + along.x * far; array[slot++] = y + along.y * far; array[slot++] = z + along.z * far; array[slot++] = radius;
      array[slot++] = axis.x * thin; array[slot++] = axis.y * thin; array[slot++] = axis.z * thin; array[slot++] = phase;
    };
    for (const { at, out, grown, size } of this.sites) {
      const radius = size * swell * Math.sqrt(grown);
      if (grown > 0.02) put(at, out, radius, radius, face, 1, 0);
    }
    for (const { at, speed, radius, phase } of this.rising) put(at, speed, late, radius, speed.lengthSq() > 1e-6 ? way.copy(speed).normalize() : face, flat(radius), phase);
    for (const { at, speed, radius, phase } of this.floating) put(at, speed, late, radius, face, flat(radius), phase);
    for (const { at, speed, radius } of this.splashes) put(at, speed, late, -radius, face, 1, 0);
    this.shape.instanceCount = slot / 8;
    this.visible = slot > 0 || this.churn.visible;
    this.places.needsUpdate = true;
  }

  override dispose() {
    super.dispose();
    this.churn.dispose();
  }

  /** How big bubbles get before they let go, against their size in a gentle fizz. */
  private get swell() { return between(0.75, 3.2, this.rate ** 1.4); }

  private scatter() {
    const { inside, random } = this, { floor, brim, widest } = inside, reach = 0.95 * widest;
    return Array.from({ length: SITES }, (): Site => {
      const angle = random() * Math.PI * 2, onFloor = random() < 0.6;
      const low = reach * Math.sqrt(random()), height = onFloor ? inside.bottom(low) : between(inside.bottom(reach), brim, random() ** 1.5);
      const across = onFloor ? low : inside.radius(height), step = 0.0005;
      // Below the floor there is nothing, so a flat one is steep and points the bubble straight up.
      const slope = (inside.radius(height + step) - (height - step < floor ? 0 : inside.radius(height - step))) / (2 * step);
      return {
        at: new Vector3(across * Math.cos(angle), height, across * Math.sin(angle)),
        out: new Vector3(-Math.cos(angle), slope, -Math.sin(angle)).normalize(),
        wakes: random() * (onFloor ? 0.6 : 1), size: Math.min(widest * 0.2, 0.0004 * Math.exp((random() + random() - 1) * 1.2)),
        pace: between(0.6, 1.4, random()), grown: 0,
      };
    });
  }

  private grow(site: Site, swell: number, dt: number) {
    const { rate, inside, random } = this;
    if (rate <= 0 || site.wakes > rate * 1.3 + 0.03 || site.at.dot(inside.face) > inside.surface - 0.002) {
      // Gas that stays behind goes back into the liquid.
      site.grown = Math.max(0, site.grown - dt * 0.4);
      return;
    }
    site.grown += dt * site.pace * between(1, 7.5, rate);
    const bubble = site.grown >= 1 && this.spare.pop();
    if (!bubble) return;
    bubble.radius = site.size * swell;
    bubble.rise = riseSpeed(bubble.radius);
    bubble.at.copy(site.at).addScaledVector(site.out, bubble.radius);
    bubble.speed.set(0, 0, 0);
    bubble.phase = random() * 100;
    this.rising.push(bubble);
    site.grown = 0;
    site.pace = between(0.6, 1.4, random());
  }

  /** Moves a rising bubble. Returns whether it has reached the surface. */
  private climb(bubble: Bubble, dt: number) {
    const { inside, rate } = this, { at, speed, radius } = bubble, time = this.steps * dt;
    const churn = rate ** 2 * 0.11, wobble = 0.085 * ramp(0.0006, 0.0022, radius);
    const middle = 1 - 2 * Math.min(1, Math.sqrt(at.x * at.x + at.z * at.z) / inside.radius(at.y)) ** 2;
    bubble.phase += dt * 34;
    way.copy(inside.face).multiplyScalar(bubble.rise + churn * middle);
    way.x += wobble * Math.cos(bubble.phase) + churn * Math.sin(90 * at.y + 40 * at.z + 3 * time);
    way.z += wobble * Math.sin(bubble.phase * 0.83) + churn * Math.sin(80 * at.y + 50 * at.x - 2.4 * time);
    speed.lerp(way, dt / 0.035);
    at.addScaledVector(speed, dt);
    this.keepIn(bubble);
    if (at.dot(inside.face) < inside.surface - radius) return false;
    bubble.left = between(0.1, 1.5, this.random() ** 2) * between(1, 0.1, rate);
    return true;
  }

  /** Lets a bubble drift to the glass. Returns whether it has burst. */
  private float(bubble: Bubble, dt: number) {
    const { inside } = this, { at, speed, radius } = bubble, across = Math.sqrt(at.x * at.x + at.z * at.z);
    at.addScaledVector(inside.face, inside.surface - radius * 0.35 - at.dot(inside.face));
    speed.set(at.x, 0, at.z).multiplyScalar(across > 1e-4 ? 0.012 / across : 0);
    at.addScaledVector(speed, dt);
    this.keepIn(bubble);
    bubble.left -= dt;
    if (bubble.left > 0) return false;
    if (radius > 0.001 && !this.calm) {
      this.churn.heave(at, radius);
      this.splash(bubble);
    }
    return true;
  }

  /** Moves a splash. Returns whether it has landed. */
  private fall({ at, speed }: Bubble, dt: number) {
    const { inside } = this;
    speed.addScaledVector(inside.face, -GRAVITY * dt);
    at.addScaledVector(speed, dt);
    return at.dot(inside.face) < inside.surface || Math.sqrt(at.x * at.x + at.z * at.z) > inside.radius(at.y);
  }

  /** Throws up a few drops where a big bubble bursts. */
  private splash({ at, radius }: Bubble) {
    const { inside: { face }, random } = this;
    for (let drops = Math.floor(random() * 3); drops > 0; drops--) {
      const drop = this.spare.pop();
      if (!drop) return;
      drop.radius = radius * between(0.12, 0.28, random());
      drop.at.copy(at).addScaledVector(face, radius * 0.4);
      drop.speed.set(random() - 0.5, 0, random() - 0.5).multiplyScalar(0.25).addScaledVector(face, between(0.2, 0.55, random()));
      this.splashes.push(drop);
    }
  }

  private keepIn({ at, radius }: Bubble) {
    const across = Math.sqrt(at.x * at.x + at.z * at.z), most = Math.max(0, this.inside.radius(at.y) - radius);
    if (across > most) {
      at.x *= most / across;
      at.z *= most / across;
    }
    at.y = Math.max(at.y, this.inside.floor + radius);
  }

  /** Bubbles at the surface push each other aside. */
  private jostle() {
    const { floating } = this;
    for (let i = 0; i < floating.length; i++) {
      const { at, radius } = floating[i];
      for (let j = i + 1; j < floating.length; j++) {
        const other = floating[j], dx = other.at.x - at.x, dz = other.at.z - at.z, room = radius + other.radius, apart = dx * dx + dz * dz;
        if (apart > room * room || apart < 1e-12) continue;
        const gap = Math.sqrt(apart), push = (0.45 * (room - gap)) / gap;
        at.x -= dx * push;
        at.z -= dz * push;
        other.at.x += dx * push;
        other.at.z += dz * push;
      }
    }
  }
}

/** Takes one bubble out of a list, whose order does not matter, and puts it in another. */
function move(from: Bubble[], i: number, to: Bubble[]) {
  to.push(from[i]);
  from[i] = from[from.length - 1];
  from.pop();
}

/** How flat a rising bubble gets: 1 is round. Bigger ones are flatter. */
const flat = (radius: number) => 1 / (1 + 1.1 * ramp(0.0006, 0.0035, radius));
