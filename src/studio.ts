import { BackSide, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, type Texture, type WebGLRenderer } from "three";

const ROOM = 0.95;

/** A soft edge: 0 at both ends of a card, and 1 once `rim` of its length has passed. */
function soft(at: number, rim: number) {
  const t = Math.min(1, (0.5 - Math.abs(at)) / rim);
  return t * t * (3 - 2 * t);
}

/** A card that fades into the room at its edges, so that highlights on glass have no cut ends. */
function card(light: number, width: number, height: number) {
  const shape = new PlaneGeometry(1, 1, 8, 24), { position } = shape.attributes, tone = new Color(), tones: number[] = [];
  for (let i = 0; i < position.count; i++) {
    tone.setScalar(ROOM + (light - ROOM) * soft(position.getX(i), 0.25) * soft(position.getY(i), 0.45)).toArray(tones, i * 3);
  }
  shape.setAttribute("color", new Float32BufferAttribute(tones, 3));
  const mesh = new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.scale.set(width, height, 1);
  return mesh;
}

/**
 * Light for glass, as a photographer would set it up: pale all round, dark cards that draw the outlines, and tall lamps for the highlights.
 * Use it as `scene.environment`.
 */
export function studio(renderer: WebGLRenderer): Texture {
  const scene = new Scene(), room = new MeshBasicMaterial({ side: BackSide });
  room.color.setScalar(ROOM);
  scene.add(new Mesh(new SphereGeometry(10, 32, 16), room));
  const stand = (light: number, width: number, height: number, turn: number, up: number) => {
    const mesh = card(light, width, height);
    mesh.position.set(Math.sin(turn) * 5, up, Math.cos(turn) * 5);
    mesh.rotation.y = turn;
    scene.add(mesh);
  };
  for (const turn of [0.75, 2.4, 3.9, 5.5]) stand(0.05, 2, 12, turn, 0);
  stand(14, 1.3, 11, -0.95, 1.5);
  stand(9, 0.55, 11, 1.25, 1.5);
  const roof = card(4, 6, 4);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(-1, 5, 0);
  scene.add(roof);
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(scene, 0, 0.1, 100);
  generator.dispose();
  scene.traverse((part) => {
    if (part instanceof Mesh) part.material.dispose(), part.geometry.dispose();
  });
  return texture;
}
