import { CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const STEEL = new MeshStandardMaterial({ color: "#b4bbc9", metalness: 0.95, roughness: 0.24 });
const CLAMP = new MeshStandardMaterial({ color: "#2a2f3a", roughness: 0.4 });
const BASE = new MeshStandardMaterial({ color: "#f4f5f8", roughness: 0.35 });

function blur() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), g = canvas.getContext("2d")!;
  const fade = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  fade.addColorStop(0, "rgba(16,19,26,.5)");
  fade.addColorStop(0.55, "rgba(16,19,26,.18)");
  fade.addColorStop(1, "rgba(16,19,26,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  map.anisotropy = 8;
  return map;
}

const SHADOW = new MeshBasicMaterial({ map: blur(), transparent: true, depthWrite: false, toneMapped: false });

/** Soft dark patch that seats an object on the bench. */
export function shadow(width: number, depth = width) {
  const mesh = new Mesh(new PlaneGeometry(width, depth), SHADOW);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  return mesh;
}

/** A retort stand to put glassware on. Its clamp grips a tube of radius `grip` that stands `clampAt` above its base. */
export function stand(height: number, clampAt: number, grip: number) {
  const x = 0.1, z = -0.05, thick = 0.012;
  const base = new Mesh(new RoundedBoxGeometry(0.24, thick, 0.17, 3, 0.004), BASE);
  base.position.set(0.035, -thick / 2, -0.01);
  const rod = new Mesh(new CylinderGeometry(0.005, 0.005, height, 24), STEEL);
  rod.position.set(x, height / 2, z);
  const boss = new Mesh(new RoundedBoxGeometry(0.024, 0.026, 0.024, 3, 0.004), CLAMP);
  boss.position.set(x, clampAt, z);
  const arm = new Mesh(new CylinderGeometry(0.004, 0.004, Math.hypot(x, z) - grip, 16), STEEL), centre = 0.5 + grip / Math.hypot(x, z) / 2;
  arm.rotation.set(0, Math.atan2(-z, x), Math.PI / 2, "YXZ");
  arm.position.set(x * centre, clampAt, z * centre);
  const collar = new Mesh(new CylinderGeometry(grip + 0.003, grip + 0.003, 0.014, 32), CLAMP);
  collar.position.y = clampAt;
  const ground = shadow(0.36, 0.28);
  ground.position.set(0.035, -thick, -0.01);
  return new Group().add(ground, base, rod, boss, arm, collar);
}
