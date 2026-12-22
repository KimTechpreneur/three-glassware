import { CanvasTexture, Mesh, MeshBasicMaterial, type Object3D } from "three";

/** Prints every scale and label again in one colour, because the kit draws them for a white page. */
export function inkMarks(items: Object3D, colour: string) {
  items.traverse((part) => {
    if (!(part instanceof Mesh && part.material instanceof MeshBasicMaterial && part.material.map instanceof CanvasTexture)) return;
    const { map } = part.material, canvas = map.image as HTMLCanvasElement, pen = canvas.getContext("2d")!;
    pen.shadowBlur = 0;
    pen.globalCompositeOperation = "source-in";
    pen.fillStyle = colour;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    map.needsUpdate = true;
  });
}
