import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, Vector3, type WebGLRenderer } from "three";

interface Panel { at: [x: number, y: number, z: number]; size: [width: number, height: number]; glow: number }

/**
 * On a dark page the room is black and tall lamps draw bright lines along the edges of the glass.
 * On a light page the room is white and black cards draw the edges, as photographers of glass do.
 */
const DARK: { room: number; panels: Panel[] } = {
  room: 0.05,
  panels: [
    { at: [-4, 1, 1.5], size: [1.1, 6], glow: 16 },
    { at: [3.6, 1, -2.2], size: [0.5, 6], glow: 22 },
    { at: [0.5, 5, -1], size: [5, 2.4], glow: 5 },
    { at: [0, -4, 0], size: [8, 8], glow: 0.35 },
  ],
};
const LIGHT: { room: number; panels: Panel[] } = {
  room: 1.1,
  panels: [
    { at: [-4, 1, 1.5], size: [1.4, 6], glow: 7 },
    { at: [0, 5, -1], size: [5, 3], glow: 4 },
    { at: [4, 0, 1], size: [0.9, 8], glow: 0 },
    { at: [-2.4, 0, -4], size: [0.6, 8], glow: 0 },
  ],
};

/** Photographs a small room full of lamps for the glass to reflect. */
export function studio(renderer: WebGLRenderer, dark: boolean) {
  const { room, panels } = dark ? DARK : LIGHT, scene = new Scene(), middle = new Vector3();
  const paint = (glow: number) => new MeshBasicMaterial({ color: new Color(glow, glow, glow) });
  const walls = new Mesh(new BoxGeometry(12, 12, 12), paint(room));
  walls.material.side = BackSide;
  scene.add(walls);
  for (const { at, size, glow } of panels) {
    const panel = new Mesh(new PlaneGeometry(...size), paint(glow));
    panel.position.set(...at);
    panel.lookAt(middle);
    scene.add(panel);
  }
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(scene, 0.01);
  generator.dispose();
  return texture;
}
