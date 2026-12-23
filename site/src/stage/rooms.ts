import { BackSide, BoxGeometry, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, type Texture, type WebGLRenderer } from "three";
import { studio } from "three-glassware";
import type { Room } from "@/content/rooms.ts";

/** A dark room with one tall window of six panes, on the left. */
function windowed() {
  const scene = new Scene(), pane = new BoxGeometry();
  const add = (geometry: BoxGeometry | SphereGeometry, light: number) => {
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: BackSide }));
    mesh.material.color.setScalar(light);
    scene.add(mesh);
    return mesh;
  };
  add(new SphereGeometry(10, 32, 16), 0.32);
  for (let i = 0; i < 6; i++) {
    const mesh = add(pane, 16);
    mesh.scale.set(0.1, 1.7, 1.15);
    mesh.position.set(-4.4, 0.2 + 1.9 * Math.floor(i / 2), 1.2 + 1.35 * (i % 2));
    mesh.lookAt(0, mesh.position.y, 0);
    mesh.rotateY(Math.PI / 2);
  }
  // Light that the floor sends back.
  const floor = add(pane, 1.4);
  floor.scale.set(7, 0.1, 5);
  floor.position.y = -4;
  return scene;
}

/** Light for the glass, ready to use as an environment. */
export async function light(room: Room, renderer: WebGLRenderer): Promise<Texture> {
  if (room === "studio") return studio(renderer);
  const scene = room === "window" ? windowed() : new (await import("three/addons/environments/RoomEnvironment.js")).RoomEnvironment();
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(scene, 0.01, 0.1, 100);
  generator.dispose();
  scene.traverse((part) => {
    if (part instanceof Mesh) part.material.dispose(), part.geometry.dispose();
  });
  return texture;
}
