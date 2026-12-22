// The lighting and renderer that the pictures and the benchmark share.
import { NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function stage(width: number, height: number) {
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor("#e9edf3");
  renderer.setSize(width, height);
  document.body.append(renderer.domElement);
  const scene = new Scene(), camera = new PerspectiveCamera(30, width / height, 0.01, 30);
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.02).texture;
  return { renderer, scene, camera };
}
