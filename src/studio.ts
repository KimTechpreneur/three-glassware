import { BackSide, BoxGeometry, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, type WebGLRenderer } from "three";

/**
 * Light for glass, as a photographer would set it up: pale all round, dark cards that draw the outlines, and tall lamps for the highlights.
 * Use it as `scene.environment`.
 */
export function studio(renderer: WebGLRenderer) {
  const scene = new Scene(), box = new BoxGeometry();
  const paint = (light: number) => {
    const material = new MeshBasicMaterial({ side: BackSide });
    material.color.setScalar(light);
    return material;
  };
  const card = (light: number, width: number, height: number, turn: number, up: number) => {
    const mesh = new Mesh(box, paint(light));
    mesh.scale.set(width, height, 0.1);
    mesh.position.set(Math.sin(turn) * 5, up, Math.cos(turn) * 5);
    mesh.rotation.y = turn;
    scene.add(mesh);
  };
  scene.add(new Mesh(new SphereGeometry(10, 32, 16), paint(0.95)));
  for (const turn of [0.75, 2.4, 3.9, 5.5]) card(0.05, 1.5, 9, turn, 0);
  card(14, 1, 7, -0.95, 1.5);
  card(9, 0.4, 7, 1.25, 1.5);
  const roof = new Mesh(box, paint(5));
  roof.scale.set(5, 0.1, 3);
  roof.position.set(-1, 5, 0);
  scene.add(roof);
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(scene, 0, 0.1, 100);
  generator.dispose();
  scene.traverse((part) => {
    if (part instanceof Mesh) part.material.dispose(), part.geometry.dispose();
  });
  return texture;
}
