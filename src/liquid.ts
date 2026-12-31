import { Color, FrontSide, MeshStandardMaterial, Vector2, Vector3, Vector4 } from "three";
import { ENVIRONMENT, TINT, tints } from "./light.ts";
import { gather, type Lip } from "./lip.ts";
import type { Faces } from "./materials.ts";
import { bendable } from "./outline.ts";
import type { Profile } from "./volume.ts";

/** Room for an outline in the shader. Longer ones get a program of their own. */
const POINTS = 16;
/** Wet glass magnifies its liquid until the wall disappears, so the liquid is drawn up to this much wider, in metres. */
const SWELL = 0.0007;
const swollen = (radius: number) => radius + Math.min(SWELL, radius * 0.15);
/** How far the bottom corner is cut, so that it stays inside the rounded glass. */
const BEVEL = 0.0022;
const UP = new Vector3(0, 1, 0);
/** World height of the surface when there is no liquid. */
const NOWHERE = -1e6;

/** GLSL that knows a place, the line of sight and the surface of the liquid, all in the vessel's own space. */
export const SIGHT = {
  passed: /* glsl */ `
    centroid varying vec3 vAt;
    varying vec3 vRay;
    varying vec4 vSurface;`,
  given: /* glsl */ `
    uniform vec3 uPoint, uNormal;
    uniform float uUnit;`,
  found: /* glsl */ `
    vAt = position;
    mat3 turn = mat3(modelMatrix);
    vRay = (isOrthographic ? (vec4(0.0, 0.0, -1.0, 0.0) * viewMatrix).xyz : (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition) * turn;
    vSurface = vec4(uNormal * turn, dot(uNormal, uPoint - modelMatrix[3].xyz)) / uUnit;`,
};

/** GLSL for how far a lip pulls out a point of round glass, along -x. The same as `pull`, and less and less towards the axis. */
const SPOUT = /* glsl */ `
  uniform vec4 uLip;
  uniform vec2 uMouth;
  // How high over the surface a place is, and how far the lip has pulled it.
  varying vec2 vOver;
  float pulled(vec3 p) {
    float wide = max(length(p.xz), 1e-6), up = max(p.y - uLip.y, 0.0) / uLip.z, aside = min((1.0 + p.x / wide) / uLip.w, 1.0);
    return uLip.x * up * up * (1.0 - aside) * (1.0 - aside) * (1.0 - 0.42 * aside) * smoothstep(0.0, 0.8 * uMouth.x, wide);
  }`;

const DEPTH = /* glsl */ `
  uniform float uCloud;

  // Depth of colour of a thread, as a share of its vessel's. By its own thickness it would look like water.
  const float THREAD = 0.6;

  // Share of the light that solid grains send back before it gets through, along with the colour of the liquid.
  float hidden(float run) { return 1.0 - pow(max(1.0 - uCloud, 0.001), run); }`;

const TRACE = /* glsl */ `
  uniform vec2 uOutline[POINTS], uLean[POINTS], uRipple;
  uniform int uPoints;
  uniform float uWidth, uLens;
  uniform vec3 uCurve, uRoom, uMiddle;
  uniform mat4 modelViewMatrix, projectionMatrix;

  // The way out of the inside at a point, where the glass leans by an angle from upright.
  vec3 facing(vec3 p, float lean) { return vec3(p.x, 0.0, p.z) / max(length(p.xz), 1e-6) * cos(lean) - vec3(0.0, sin(lean), 0.0); }

  // Radius of the inside at a height, and how far it leans there.
  vec2 wall(float y) {
    vec2 found = vec2(0.0);
    for (int i = 1; i < uPoints; i++) {
      vec2 a = uOutline[i - 1], b = uOutline[i];
      if (b.y <= a.y) continue;
      float share = (y - a.y) / (b.y - a.y);
      found = vec2(mix(a.x, b.x, share), mix(uLean[i].x, uLean[i].y, clamp(share, 0.0, 1.0)));
      if (y <= b.y) break;
    }
    return found;
  }

  // How far a ray inside runs before it leaves round glass, and the way out there. Exact, since the inside is a stack of cones and flat rings.
  float pierce(vec3 o, vec3 d, out vec3 n) {
    bool up = d.y > 0.0;
    float run = 0.0, steep = up ? max(d.y, 1e-6) : min(d.y, -1e-6);
    n = up ? d : vec3(0.0, -1.0, 0.0);
    for (int tried = 1; tried < uPoints; tried++) {
      int i = up ? tried : uPoints - tried;
      vec2 a = uOutline[i - 1], b = uOutline[i], end = up ? b : a;
      run = (end.y - o.y) / steep;
      // No piece bends inwards, so it can only be the way out if the ray is outside of it at the far end.
      if (run <= 0.0 || length(o.xz + d.xz * run) < end.x) continue;
      if (b.y <= a.y) return run;
      float k = (b.x - a.x) / (b.y - a.y), r = a.x + k * (o.y - a.y);
      float A = dot(d.xz, d.xz) - k * k * d.y * d.y, B = dot(o.xz, d.xz) - k * r * d.y, C = dot(o.xz, o.xz) - r * r, s = sqrt(max(B * B - A * C, 0.0));
      float t = B > 0.0 ? -C / (B + s) : (s - B) / A;
      vec3 p = o + d * t;
      // A ray may start a hair outside, and come in further on. Pieces overlap by a hair too, or some rays would slip out between two.
      if (t < -2e-5 || p.y < a.y - 2e-5 || p.y > b.y + 2e-5) continue;
      float share = (p.y - a.y) / (b.y - a.y);
      n = facing(p, mix(uLean[i].x, uLean[i].y, share));
      // The last piece stands for the open mouth, which throws nothing back.
      if (i == uPoints - 1) n = normalize(mix(n, d, share));
      return max(t, 0.0);
    }
    return max(run, 0.0);
  }

  // How far the last ray ran before it touched the glass at all.
  float touch;

  // The same as pierce, for glass with a lip.
  float leave(vec3 o, vec3 d, out vec3 n) {
    float run = pierce(o, d, n), drawn = pulled(o);
    run += max((drawn - pulled(o + d * run)) * n.x, 0.0) / max(dot(d, n), 0.2);
    touch = run;
    if (drawn > 0.0 && d.y < 0.0) {
      // The floor of a lip rises towards the vessel, so a ray along it soon leaves through it.
      float soon = 0.0, past = 0.0, from = 0.0, last = 0.0;
      for (int i = 1; i <= 6; i++) {
        float t = min(run, (uLip.y - o.y) / d.y) * float(i * i) / 36.0;
        vec3 p = o + d * t;
        p.x += pulled(p) - drawn;
        float gap = wall(p.y).x - length(p.xz);
        if (gap < 0.0 && past == 0.0) soon = mix(from, t, last / (last - gap));
        past = min(past, gap);
        last = gap;
        from = t;
      }
      // Fades in where the ray grazes that floor, or the lip would show hard edges.
      float hit = smoothstep(0.0, 0.0005, -past);
      vec3 p = o + d * soon;
      n = normalize(mix(n, facing(p, atan(tan(wall(p.y).y) - 2.0 * pulled(p) / max(p.y - uLip.y, 1e-4) * p.x / length(p.xz))), hit));
      if (past < 0.0) touch = soon;
      run = mix(run, soon, hit);
    }
    return run;
  }

  // Depth of colour after a run that began where the inside is this wide. A narrow stem shows as much as the drops that leave it.
  float depth(float run, float wide) { return max(run / uWidth, THREAD * min(run / wide, 1.0)); }

  // In a narrow tube water climbs the glass, so its surface is the lower half of an ellipsoid of air. A flat one is the
  // same without an end to the sides. This is how far a place is below the middle of it, as a share of its height.
  float under(vec3 p) { return 1.0 + (vSurface.w - dot(vSurface.xyz, p)) / uCurve.x; }

  // The way up from the surface.
  vec3 upward(vec3 p) { return normalize(vSurface.xyz * under(p) / uCurve.x - vec3(p.x, 0.0, p.z) * uCurve.y); }

  // How deep the last ray dips into that air, from 0 where it only touches it.
  float dip;

  // Where a ray goes into that air, and where it comes out.
  vec2 hollow(vec3 o, vec3 d) {
    float low = under(o), rise = dot(vSurface.xyz, d) / uCurve.x;
    float A = dot(d.xz, d.xz) * uCurve.y + rise * rise, B = dot(o.xz, d.xz) * uCurve.y - low * rise, s = B * B - A * (dot(o.xz, o.xz) * uCurve.y + low * low - 1.0);
    dip = s / A;
    return s > 0.0 ? (vec2(-1.0, 1.0) * sqrt(s) - B) / A : vec2(-1.0);
  }

  // How far the last ray would have run to the glass, how much it met the surface instead, and how far it ran in liquid beyond that.
  float whole, met, rest;

  // How far a ray that leaves the glass after a run gets, if the surface stops it too. That takes over bit by bit above the line where it
  // meets the glass, or the line would look like the top of a second liquid.
  float traverse(vec3 o, vec3 d, float run) {
    whole = run;
    vec2 air = hollow(o, d);
    float rise = uCurve.z > 0.0 ? 1.0 : dot(vSurface.xyz, d);
    // A ray can start in that air, since the glass that is drawn has flat sides. It never goes down into a flat surface.
    air = rise > 0.0 && air.y > 2e-5 ? clamp(air, 0.0, run) : vec2(run);
    met = smoothstep(0.0, 0.12 * uWidth / max(rise, 1e-3), air.y - air.x);
    rest = air.y < run && under(o + d * air.y) > 0.0 ? run - air.y : 0.0;
    return air.x;
  }

  // Share of the light that a slanted face throws back.
  float thrown(float straight) { return 1.0 - smoothstep(0.62, 0.92, straight); }

  vec3 lit(vec3 way, float blur) { return environment(normalize(mat3(modelViewMatrix) * way), blur); }

  // Light that comes in where a ray leaves, and in alpha how much it replaces of what is right behind.
  vec4 beyond(vec3 at, vec3 way, vec3 n, vec3 d, vec3 through, float blur) {
    #ifdef TINTS
      return vec4(0.0);
    #else
      // Past the angle of total reflection it skims the glass, so its direction never jumps.
      float slant = 1.33 * dot(way, n);
      vec3 off = normalize(1.33 * way + (sqrt(max(slant * slant - 0.7689, 0.0)) - slant) * n);
      // A full vessel is a strong lens. Light that leaves near the floor comes more from right behind, off the bench.
      float lens = max(uLens, 0.5 - 0.5 * min(through.r, min(through.g, through.b)));
      float bend = mix(lens, 0.95, smoothstep(0.03, 0.75, 1.0 - dot(off, d))) * smoothstep(-0.3, 1.0, (at.y - uOutline[0].y) / (0.15 * uWidth));
      return bend * vec4(through * mix(1.5, 1.0, uLens) * lit(off, blur), 1.0);
    #endif
  }`;

/** Special depth buffers go by other rules, under names that have changed over the versions. */
const DEEP = /* glsl */ `
  #if !(defined(TINTS) || defined(USE_LOGDEPTHBUF) || defined(USE_LOGARITHMIC_DEPTH_BUFFER) || defined(USE_REVERSEDEPTHBUF) || defined(USE_REVERSED_DEPTH_BUFFER))
    #define DEEP
  #endif`;

const BODY = /* glsl */ `
  vec3 d = normalize(vRay), drawn = vAt - vec3(vOver.y, 0.0, 0.0), at = drawn + vec3(pulled(vAt), 0.0, 0.0), n, exit;
  float above = vOver.x, cover = 1.0, mirror = 0.0, far;
  vec2 side;
  #ifdef DEEP
    // What stands in the liquid may be drawn later than it, so it only hides what is behind. Nothing else
    // is drawn with a bend, so that is found without one, and a little early to cover the glass itself.
    far = leave(at, d, exit);
    vec4 end = projectionMatrix * modelViewMatrix * vec4(drawn + d * (touch - 0.0005), 1.0);
    gl_FragDepth = 0.5 + 0.5 * end.z / end.w;
  #endif
  // The liquid creeps up the glass, which draws a dark line round the front of its surface, but not across an open mouth.
  float curved = min(900.0 * uCurve.z, 1.0), pixel = max(fwidth(above), 1e-5), creep = (1.0 - smoothstep(0.3, 1.0, abs(above - uCurve.z) / max(0.0007 - 0.0004 * curved, 1.5 * pixel))) * step(vAt.y, uMouth.y - 1e-4);
  if (above > uCurve.z) {
    // Seen through the empty part, so carry on down to the surface.
    #ifndef DEEP
      far = leave(at, d, exit);
    #endif
    // Seen along the surface, a hair in height moves the place where the ray meets it a long way.
    drawn += vSurface.xyz * (above + vSurface.w - dot(vSurface.xyz, drawn));
    float fall = hollow(drawn, d).y;
    cover = min(fall, under(drawn + d * fall)) > 0.0 ? smoothstep(0.0, pixel / max(-dot(vSurface.xyz, d), 0.001), far - fall) : 0.0;
    if (cover + creep <= 0.0) discard;
    at = drawn + d * max(fall, 0.0);
    at.x += pulled(at);
    vec3 spread = at - uMiddle;
    side = wall(at.y);
    float away = length(at.xz), gap = side.x - away, apart = length(spread), wave = apart - uRipple.x;
    // At the very edge of the glass a ray can start just outside, and miss.
    cover *= step(0.0, gap);
    float climb = 0.9 * (1.0 - curved) * exp(-gap / 0.0012), ring = uRipple.y * 0.35 * sin(wave * 900.0) * exp(-wave * wave * 40000.0);
    n = normalize(upward(at) - climb * facing(at, 0.0) + spread / max(apart, 1e-5) * ring);
    mirror = 0.02 + 0.98 * pow(1.0 - clamp(-dot(d, n), 0.0, 1.0), 5.0);
  } else {
    side = wall(at.y);
    // A lip is drawn in flat pieces, some a hair outside of the round wall. From there a ray would miss the liquid.
    at.xz *= min(1.0, side.x / max(length(at.xz), 1e-6));
    n = d.y > 0.0 && at.y < uOutline[0].y + 1e-6 ? vec3(0.0, -1.0, 0.0) : d.y < 0.0 && at.y > uMouth.y - 1e-4 ? vec3(0.0, 1.0, 0.0) : facing(at, side.y);
    // Smoothed normals can turn away from the eye at an outline.
    n = normalize(n - d * max(dot(n, d) + 0.02, 0.0));
  }

  vec3 dye = max(diffuse, vec3(0.002)), way = refract(d, n, 1.0 / 1.33);
  float run = traverse(at, way, leave(at, way, exit)), wide = 2.0 * side.x;
  at += way * run;
  vec3 up = upward(at);
  // Where the line of sight only grazes a curved surface, that mirrors the dark below. This is the edge that one reads.
  float edge = met * smoothstep(0.0, fwidth(dip), dip) * curved * up.y * (1.0 - smoothstep(0.0, 0.8, dot(way, up)));
  run = mix(whole, run + rest, met);
  vec3 through = pow(dye, vec3(depth(run, wide)));
  vec4 light = beyond(at, way, exit, d, through, 0.15);
  // Light that meets a face at a slant is split: some gets out, and the rest crosses once more. Weighing both leaves no hard edges.
  float more = met * thrown(dot(way, up)) - (1.0 - met) * thrown(dot(way, exit)), back = abs(more);
  if (back > 0.0) {
    way = reflect(way, more > 0.0 ? up : exit);
    float again = traverse(at, way, pierce(at, way, exit));
    again = mix(whole, again + rest, met);
    vec3 deep = pow(dye, vec3(depth(run + again, wide)));
    // Half of it, since the room is seldom as bright as the light that was set up for the glass.
    // It goes straight on, or the edges between the faces that it leaves by would show.
    light = mix(light, 0.5 * beyond(at + way * again, way, way, d, deep, 0.3), back);
    through = mix(through, deep, back);
    run += again * back;
  }
  light = mix(light, vec4((uRoom.g < 0.1 ? 1.0 : 0.1) * through, 1.0), edge);

  #ifdef TINTS
    gl_FragColor = vec4(mix(vec3(1.0), mix(through, 0.55 * pow(dye, vec3(0.6)), creep), max(cover, creep)), 1.0);
  #else
    if (uCloud > 0.0) light = mix(light, vec4(diffuse * lit(n, 1.0), 1.0), hidden(depth(run, wide)));
    mirror *= 1.0 - creep;
    light *= (1.0 - mirror) * (1.0 - creep);
    if (mirror > 0.0) light += mirror * vec4(lit(reflect(d, n), 0.12), 1.0);
    gl_FragColor = vec4(light.rgb / max(light.a, 1e-4), light.a * max(cover, creep));
  #endif`;

/** A thread or a bead in the air. It is a thin round lens: clear in the middle, and bright or dark at the edges where it bends the room into view. */
const FLOWING = /* glsl */ `
  vec3 n = normalize(vNormal), d = isOrthographic ? vec3(0.0, 0.0, -1.0) : normalize(-vViewPosition), way = refract(d, n, 1.0 / 1.33);
  // Straight through a circle, so the way out mirrors the way in.
  float deep = -dot(way, n);
  // At the very edge a mirror looks straight on, and what is really behind shows better than the room.
  float straight = abs(dot(d, n)), mirror = (0.02 + 0.98 * pow(1.0 - straight, 5.0)) * smoothstep(0.0, 0.4, straight);
  vec3 off = 1.33 * way + (straight - 1.33 * deep) * (n + 2.0 * deep * way);
  // Near the edge the whole room is squeezed into a pixel, so it is averaged.
  float soft = min(length(fwidth(off)), 1.0), run = THREAD * deep;
  vec3 through = pow(max(diffuse, vec3(0.002)), vec3(run));
  float bend = smoothstep(0.0, 0.5, 1.0 - dot(off, d)), part = 1.0 - (1.0 - bend) * min(through.r, min(through.g, through.b));
  vec3 light = through * mix(vec3(1.0), environment(off, max(0.1, soft)), bend);
  if (uCloud > 0.0) {
    float share = hidden(run);
    light = mix(light, diffuse * environment(n, 1.0), share);
    part = mix(part, 1.0, share);
  }
  part = mix(part, 1.0, mirror);
  gl_FragColor = vec4(mix(light, environment(reflect(d, n), max(0.03, soft)), mirror / max(part, 1e-4)), part);`;

/**
 * How high water stands at the glass of a tube of this radius, over the lowest point of its surface, both in metres. Within 2% of the balance
 * between weight and surface tension, up to a radius of 15 mm. In wider glass the middle is flat, and it fades out.
 */
export const meniscus = (radius: number) => ((0.0044 * radius) / Math.hypot(0.0044, radius)) * Math.min(1, Math.max(0, (0.02 - radius) / 0.005));

/** Fills its shape up to a level surface. In a vessel it tints what is behind it, then adds the light it bends and mirrors. */
export class Liquid {
  readonly faces: Faces;
  readonly color = new Color("#f4f7fc");
  /**
   * Where the surface is, and what is under it. Until there is liquid, it is far below everything.
   * Solids of the colour `uGrains` hide what is behind them up to the height `uMilk` over the surface, which is 0 or less.
   */
  readonly surface = { uPoint: { value: new Vector3(0, NOWHERE, 0) }, uNormal: { value: new Vector3(0, 1, 0) }, uCurve: { value: new Vector3() }, uUnit: { value: 1 }, uWidth: { value: 1 }, uLiquid: { value: this.color }, uMilk: { value: NOWHERE }, uGrains: { value: this.color }, uRoom: { value: new Color() } };
  private readonly lip?: Lip;
  private readonly rim: number;
  private readonly uniforms = {
    ...this.surface,
    uOutline: { value: [] as Vector2[] }, uLean: { value: [] as Vector2[] }, uPoints: { value: 0 }, uRipple: { value: new Vector2() }, uMiddle: { value: new Vector3() },
    uLens: { value: 0 }, uCloud: { value: 0 }, uMouth: { value: new Vector2() }, uLip: { value: new Vector4(0, 0, 1, 1) },
  };

  /** Fills the lip of glass whose rim is at height `rim` too. */
  constructor(lip?: Lip, rim = 0) {
    this.lip = lip;
    this.rim = rim;
    this.faces = { back: this.face(), front: this.face(), fit: (outline) => this.fit(outline), move: lip && gather };
    if (lip) this.uniforms.uLip.value.set(lip.length, rim - lip.depth, lip.depth, 1 - Math.cos(lip.halfWidth));
  }

  /**
   * Sets the surface as the plane that faces `normal` and crosses the upright line through `middle` at world height `level`. `unit` is the world size of a metre.
   * Round its lowest point it curves up, by `climb` metres at the glass `radius` metres away.
   */
  settle(level: number, middle: Vector3, unit: number, normal = UP, climb = 0, radius = 0) {
    // Half the height and one over the square of the radius of the air above it. For a flat surface that is wide without end.
    this.uniforms.uCurve.value.set(climb || 1, climb && swollen(radius) ** -2, climb);
    this.uniforms.uPoint.value.copy(middle).setY(level);
    this.uniforms.uNormal.value.copy(normal);
    this.uniforms.uUnit.value = unit;
  }

  /** Takes the surface away. */
  empty() { this.uniforms.uPoint.value.y = NOWHERE; }

  /** How cloudy solids make it, from 0 for clear to 1 for milky. This is the share they hide across the widest part. */
  get cloud() { return this.uniforms.uCloud.value; }
  set cloud(share: number) {
    this.uniforms.uCloud.value = share;
    this.surface.uMilk.value = share > 0.5 ? 0 : NOWHERE;
    this.surface.uGrains.value = this.color;
  }

  /** Draws a ring on the surface, `radius` metres round a point in the vessel's own space. */
  ripple(radius: number, strength: number, middle: Vector3) {
    this.uniforms.uRipple.value.set(radius, strength);
    this.uniforms.uMiddle.value = middle;
  }

  /** Takes the inside of a vessel, and gives back the closed outline to draw. */
  private fit(inside: Vector2[]): Profile {
    const { uOutline, uLean, uPoints, uWidth, uMouth, uLens, uRoom } = this.uniforms, top = inside[inside.length - 1].y;
    // A round rim can stand a hair over the last point, and would turn the way out of the mouth downwards.
    const outline = inside.filter(({ y }) => y <= top).map(({ x, y }) => new Vector2(swollen(x), y));
    // While it pours, light that leaves by the mouth runs on through the stream, so it is traced as if the wall went on too.
    const [below, mouth] = outline.slice(-2), traced = [...outline, mouth.clone().sub(below).setLength(mouth.x / 2).add(mouth)];
    const size = POINTS * Math.ceil(traced.length / POINTS);
    for (const material of [this.faces.back, this.faces.front]) Object.assign(material.defines!, { TRACED: "", POINTS: size });
    this.faces.back.defines!.TINTS = "";
    tints(this.faces.back, (renderer, { background, environment }) => {
      // A picture that lights the scene can be seen bent all the way. Anything else is only partly known to the shader.
      uLens.value = background && background === environment ? 1 : 0;
      if (!background && renderer.getClearAlpha() === 1) renderer.getClearColor(uRoom.value);
      else uRoom.value.set(background instanceof Color ? background : "white");
    });
    // Hides the scales and near walls of vessels further back, which are drawn later.
    this.faces.front.depthWrite = true;
    uOutline.value = Array.from({ length: size }, (_, i) => traced[i] ?? new Vector2());
    uPoints.value = traced.length;
    uMouth.value = mouth;
    const ways = traced.map((point, i) => point.clone().sub(traced[Math.max(0, i - 1)]));
    const gentle = (own: Vector2, next?: Vector2) => !!next?.lengthSq() && Math.abs(own.cross(next)) < 0.6 * own.dot(next);
    // Where two pieces meet gently they share a direction, so that a curve looks round.
    const lean = (own: Vector2, next?: Vector2) => {
      const way = next && gentle(own, next) ? own.clone().add(next) : own;
      return Math.atan2(way.x, way.y);
    };
    uLean.value = Array.from({ length: size }, (_, i) => (ways[i] ? new Vector2(lean(ways[i], ways[i - 1]), lean(ways[i], ways[i + 1])) : new Vector2()));
    uWidth.value = 2 * Math.max(...inside.map(({ x }) => x));
    // Drawn with the top closed and a sharp corner cut. Light is still traced to the true corner.
    const [floor, corner, next = corner] = outline, drawn = [...outline, new Vector2(0, mouth.y)];
    const cut = Math.min(BEVEL, corner.x - floor.x, corner.distanceTo(next));
    if (floor.y === corner.y && !gentle(ways[1], ways[2])) drawn.splice(1, 1, new Vector2(corner.x - cut, corner.y), next.clone().sub(corner).setLength(cut).add(corner));
    const line = drawn.map(({ x, y }) => [x, y] as const);
    return this.lip ? bendable(line, this.lip, this.rim) : line;
  }

  private face() {
    const material = new MeshStandardMaterial({ transparent: true, depthWrite: false, side: FrontSide });
    material.color = this.color;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", `
          ${SIGHT.given}${SIGHT.passed}${SPOUT}
          void main() {`)
        .replace("#include <begin_vertex>", `
          #include <begin_vertex>
          #ifdef TRACED
            vOver.y = pulled(position);
            transformed.x -= vOver.y;
            ${SIGHT.found}
            vOver.x = dot(vSurface.xyz, transformed) - vSurface.w;
          #endif`);
      shader.fragmentShader = `${shader.fragmentShader.split("void main() {")[0]}${ENVIRONMENT}${DEPTH}
        #ifdef TRACED
          ${DEEP}${SIGHT.passed}${SPOUT}
          ${TRACE}
        #endif
        void main() {
          #include <clipping_planes_fragment>
          #include <logdepthbuf_fragment>
          #ifdef TRACED
            ${BODY}
          #else
            ${FLOWING}
          #endif
          #ifdef TINTS
            ${TINT}
          #else
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          #endif
        }`;
    };
    material.customProgramCacheKey = () => "glassware-liquid";
    return material;
  }
}
