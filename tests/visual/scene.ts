// The lighting and renderer that the pictures and the benchmark share.
import { NeutralToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { studio } from "../../src/index.ts";

export function stage(width: number, height: number) {
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor("#e9edf3");
  renderer.setSize(width, height);
  document.body.append(renderer.domElement);
  const scene = new Scene(), camera = new PerspectiveCamera(30, width / height, 0.01, 30);
  scene.environment = studio(renderer);
  return { renderer, scene, camera };
}
