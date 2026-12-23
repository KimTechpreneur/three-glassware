import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector4, type WebGLRenderer } from "three";
import type { Beaker } from "three-glassware";

/** How far the wall is behind the glass, in metres. */
const BEHIND = 0.09;
/** The same for a single piece. Equipment is deeper than glass. */
const FAR = 0.4;
/** On a dark and on a light page: the light of the lamp, how much of the light on the page comes from it, and how bright coloured light is beside it. */
const DARK = { lamp: new Color(0.085, 0.142, 0.138), share: 0, gather: 1 };
const LIGHT = { lamp: new Color(0.62, 0.64, 0.63), share: 0.55, gather: 0.3 };

/**
 * The wall behind the glass. A soft lamp lights it from the front left, so the glass throws its shadow there,
 * and light that crosses the liquid arrives in its colour.
 */
export class Wall extends Mesh<PlaneGeometry, ShaderMaterial> {
  readonly uniforms = {
    page: { value: new Color() },
    lamp: { value: DARK.lamp }, share: { value: 0 }, gather: { value: 1 },
    /** Middles of the two pools of light, in metres, how strong each is, how much larger the first is than behind a beaker, and how far the second may reach to the sides. */
    pool: { value: new Vector2() }, poolGlow: { value: 1 }, reach: { value: 1 },
    spot: { value: new Vector2() }, spotGlow: { value: 0 }, spotRoom: { value: 1 },
    /** The beaker on the wall: its place, the turn as sine and cosine, and the height of its surface. */
    beaker: { value: new Vector4(9, 9, 0, 1) }, surface: { value: 0 },
    /** The tube on the wall: its middle, half its width, its top and its surface. It ends at the tap. */
    tube: { value: new Vector4(1, 1, 0, 0) },
    liquid: { value: new Color() },
    /** Where the light has to end, in pixels from the bottom of the canvas, and how sharp the canvas is. */
    ceiling: { value: 1e6 }, ratio: { value: 1 },
    /** Over what share of the way to the edges of the view the light fades and the wall with it, or 0 for a view with no edges. */
    edge: { value: 0 },
    /** Moves the net of light that ripples throw. */
    time: { value: 0 }, stir: { value: 0 },
  };

  constructor() {
    super(new PlaneGeometry(4, 4));
    this.material = new ShaderMaterial({
      uniforms: this.uniforms,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      vertexShader: "varying vec2 at; varying vec4 seen; void main() { vec4 p = modelMatrix * vec4(position, 1.0); at = p.xy; seen = gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `
        uniform vec3 page, lamp, liquid;
        uniform vec2 pool, spot;
        uniform vec4 beaker, tube;
        uniform float share, gather, poolGlow, reach, spotGlow, spotRoom, surface, ceiling, ratio, time, stir, edge;
        varying vec2 at;
        varying vec4 seen;

        // Light of a large lamp on a wall: flat in the middle, then falling with the square of the distance.
        float light(vec2 from, vec2 size) { vec2 d = (at - from) / size; float k = 1.0 / (1.0 + dot(d, d)); return k * k; }
        // Distance to a box with rounded corners.
        float box(vec2 p, vec2 size, float corner) { vec2 d = abs(p) - size + corner; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner; }
        float inside(float d, float soft) { return smoothstep(soft, -soft, d); }

        void main() {
          float glow = poolGlow * light(pool, vec2(0.072, 0.066) * reach) + spotGlow * light(spot, vec2(0.03, 0.07)) * smoothstep(spotRoom, spotRoom * 0.4, abs(at.x));
          vec3 passed = vec3(1.0), tint = pow(max(liquid, vec3(0.02)), vec3(0.8)) * gather;

          // The shadow is larger than the beaker and gets softer away from it.
          vec2 p = (at - beaker.xy) / 1.08;
          p = vec2(p.x * beaker.w + p.y * beaker.z, p.y * beaker.w - p.x * beaker.z) - vec2(0.0, 0.041);
          float glass = box(p, vec2(0.034, 0.042), 0.008), shade = inside(glass, 0.009);
          float wet = inside(glass + 0.003, 0.008) * smoothstep(0.006, -0.006, at.y - surface);
          passed *= 1.0 - 0.5 * shade + 0.35 * gather * exp(-pow((glass + 0.005) / 0.003, 2.0));
          // A vessel full of liquid gathers the light into a bright patch on its far side, and ripples draw a net in it.
          float net = 1.0 + stir * 0.4 * sin(p.x * 210.0 + time * 1.7 + 3.0 * sin(p.y * 120.0 - time)) * sin(p.y * 170.0 - time * 1.3);
          vec2 off = (p - vec2(-0.004, -0.018)) / vec2(0.02, 0.011);
          passed = mix(passed, tint * (2.6 + 11.0 * exp(-dot(off, off))) * net, wet);

          float across = abs(at.x - tube.x) / tube.y, shaded = smoothstep(2.3, 0.0, across) * smoothstep(0.008, -0.008, at.y - tube.z) * smoothstep(0.03, 0.06, at.y);
          passed *= 1.0 - 0.4 * shaded;
          passed = mix(passed, tint * (1.2 + 3.4 * exp(-across * across * 2.5)), shaded * smoothstep(0.012, -0.012, at.y - tube.w));

          float rim = edge > 0.0 ? smoothstep(0.0, edge, 1.0 - length(seen.xy / seen.w)) : 1.0;
          glow *= rim * smoothstep(0.0, 150.0, ceiling - gl_FragCoord.y / ratio);
          vec3 colour = page * (1.0 - share * min(glow, 1.0)) + lamp * glow * passed;
          gl_FragColor = vec4(colour, min(1.0, rim * 20.0));
          #include <colorspace_fragment>
          // Slow falls of light show steps without a little grain.
          gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        }`,
    });
    this.position.z = -BEHIND;
    this.renderOrder = -3;
    this.onBeforeRender = (renderer: WebGLRenderer) => {
      renderer.getClearColor(this.uniforms.page.value);
      this.uniforms.ratio.value = renderer.getPixelRatio();
    };
  }

  /** Lights a view of this height round a middle, and fades out before its edges. The angles are those of the camera, in radians. */
  behind(y: number, height: number, yaw: number, pitch: number) {
    const { pool, reach, edge } = this.uniforms;
    pool.value.set(Math.min(0.02, height * 0.12) - FAR * Math.tan(yaw), y + height * 0.08 - FAR * Math.tan(pitch));
    reach.value = height / 0.14;
    edge.value = 0.9;
    this.position.z = -FAR;
    return this;
  }

  set dark(dark: boolean) {
    const { lamp, share, gather } = dark ? DARK : LIGHT;
    this.uniforms.lamp.value = lamp;
    this.uniforms.share.value = share;
    this.uniforms.gather.value = gather;
  }

  /** Puts the shadow of a beaker on the wall, moved by so many metres, and the middle of the light behind it. */
  shade(beaker: Beaker, across: number, down: number) {
    const { uniforms } = this, { position: { x, y }, rotation: { z: turn } } = beaker;
    uniforms.beaker.value.set(x + across, y + down, Math.sin(turn), Math.cos(turn));
    uniforms.surface.value = beaker.level + down;
    uniforms.pool.value.set(x + across * 1.3, y + 0.02 + down * 0.3);
    uniforms.liquid.value.copy(beaker.color);
    uniforms.stir.value = Math.min(1, beaker.outflow / 8);
  }

  override dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
