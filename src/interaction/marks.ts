import { type Color, ConeGeometry, Group, Mesh, MeshBasicMaterial, type Object3D, RingGeometry, ShaderMaterial, TorusGeometry } from "three";
import { GLASS } from "../materials.ts";
import type { Vessel } from "../vessel.ts";
import type { Carry } from "./carry.ts";

/** Marks are drawn after the print on the glass. */
const LAST = 4;
const RING = new RingGeometry(0.93, 1, 72).rotateX(-Math.PI / 2);
/** Length of the arrow, in radians. */
const ARC = 0.9;
const SHAFT = new TorusGeometry(1, 0.016, 8, 32, ARC);
const HEAD = new ConeGeometry(0.06, 0.15, 24);

const ease = (now: number, goal: number, seconds: number) => goal + (now - goal) * Math.exp(-12 * seconds);

/** Whether it can be seen, as far as it and its parents say. */
export const shown = (object: Object3D | null): boolean => !object || (object.visible && object.scale.y !== 0 && shown(object.parent));

/** Light that gathers at the edges of the glass, where real glass catches it. */
export class Glow extends Group {
  private strength = 0;
  private readonly copies: { of: Mesh; mesh: Mesh }[] = [];
  private readonly material: ShaderMaterial;

  constructor(vessel: Vessel, color: Color) {
    super();
    this.material = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uColor: { value: color }, uStrength: { value: 0 } },
      vertexShader: `
        varying vec3 vNormal, vSight;
        varying float vUpright;
        void main() {
          vec4 at = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalMatrix * normal;
          vUpright = 1.0 - abs(normal.y);
          vSight = isOrthographic ? vec3(0.0, 0.0, 1.0) : -at.xyz;
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec3 vNormal, vSight;
        varying float vUpright;
        void main() {
          float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vSight)));
          // The floor is seen nearly edge on too, and would tint the liquid.
          gl_FragColor = vec4(uColor, uStrength * vUpright * smoothstep(0.6, 0.95, edge));
          #include <colorspace_fragment>
        }`,
    });
    vessel.traverse((of) => {
      if (!(of instanceof Mesh) || of.material !== GLASS.front) return;
      const mesh = new Mesh(of.geometry, this.material);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = LAST;
      this.copies.push({ of, mesh });
      this.add(mesh);
    });
  }

  update(goal: number, seconds: number) {
    this.strength = this.material.uniforms.uStrength.value = ease(this.strength, goal, seconds);
    this.visible = this.strength > 0.01;
    for (const { of, mesh } of this.copies) {
      mesh.visible = shown(of);
      of.updateWorldMatrix(true, false);
      mesh.matrix.copy(of.matrixWorld);
    }
  }

  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    this.material.dispose();
  }
}

/** A ring where a carried vessel will stand, and an arrow that shows how to pull so that it pours. */
export class Marks extends Group {
  private readonly ring: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly arrow = new Group();
  private readonly ink: MeshBasicMaterial;

  constructor(color: Color) {
    super();
    const ink = () => {
      const material = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      material.color = color;
      return material;
    };
    this.ring = new Mesh(RING, ink());
    this.ink = ink();
    const head = new Mesh(HEAD, this.ink);
    head.position.set(Math.cos(ARC), Math.sin(ARC), 0);
    head.rotation.z = ARC;
    this.arrow.add(new Mesh(SHAFT, this.ink), head);
    this.add(this.ring, this.arrow);
    this.traverse((part) => { part.renderOrder = LAST; });
  }

  update({ vessel, outline, landing, held, over, ready, pull, heading }: Carry, seconds: number) {
    const fade = (material: MeshBasicMaterial, shown: boolean) => { material.opacity = ease(material.opacity, shown ? 0.8 : 0, seconds); };
    fade(this.ring.material, held && !over);
    fade(this.ink, ready && !pull);
    this.ring.position.copy(landing).y += outline.bottom + 0.0005 * outline.unit;
    this.ring.scale.setScalar(outline.width);
    vessel.getWorldPosition(this.arrow.position).y += (outline.bottom + outline.top) / 2;
    this.arrow.rotation.set(0, heading, -ARC / 2, "YXZ");
    this.arrow.scale.setScalar(outline.width * 1.45);
  }

  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    this.ring.material.dispose();
    this.ink.dispose();
  }
}
