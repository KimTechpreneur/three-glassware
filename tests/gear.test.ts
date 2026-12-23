import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Mesh, Vector3, type BufferGeometry, type MeshStandardMaterial, type Object3D } from "three";
import { BunsenBurner, Burette, ConicalFlask, Stand, TestTube, TestTubeRack, Tripod } from "../src/index.ts";
import { CORK } from "../src/gear/parts.ts";

const near = (got: number, want: number, within = 1e-6) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);
const place = (item: Object3D) => item.getWorldPosition(new Vector3());

function meshes(item: Object3D) {
  const found: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  item.traverse((part) => { if (part instanceof Mesh) found.push(part); });
  return found;
}

/** How near a part of this material comes to the y axis of an item, in metres. */
function gap(item: Object3D, material: MeshStandardMaterial) {
  const at = new Vector3();
  let least = Infinity;
  item.updateWorldMatrix(true, true);
  for (const part of meshes(item)) if (part.material === material) {
    const points = part.geometry.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      item.worldToLocal(at.fromBufferAttribute(points, i).applyMatrix4(part.matrixWorld));
      least = Math.min(least, Math.hypot(at.x, at.z));
    }
  }
  return least;
}

test("gear stands on the bench, and carries things on its top", () => {
  for (const gear of [new Stand(), new TestTubeRack(), new Tripod(), new BunsenBurner()]) near(new Box3().setFromObject(gear).min.y, 0, 2e-4);
  const tripod = new Tripod(), flask = new ConicalFlask();
  tripod.hold(flask);
  near(place(flask).y, tripod.top);
  near(new Box3().setFromObject(new Tripod()).max.y, tripod.top);
});

test("a stand holds an item at a height, wherever the stand is", () => {
  const stand = new Stand(), burette = new Burette();
  stand.position.set(1, 2, 3);
  stand.rotation.y = 0.7;
  stand.scale.setScalar(2);
  stand.hold(burette, 0.2);
  const { x, y, z } = place(burette);
  near(x, 1);
  near(y, 2.4);
  near(z, 3);
});

test("a clamp slides with what it holds", () => {
  const flask = new ConicalFlask(), clamp = new Stand().hold(flask, 0.1);
  clamp.position.y += 0.05;
  near(place(flask).y, 0.15);
});

test("a clamp closes to the width of what it holds", () => {
  // Half the width of the tube and of the necks.
  for (const [item, radius] of [[new Burette(), 0.0067], [new ConicalFlask(), 0.017], [new ConicalFlask(1000), 0.021]] as const) {
    const cork = gap(new Stand().hold(item, 0.1), CORK);
    assert.ok(cork > radius - 1e-4 && cork < radius + 4e-4, `${cork} round ${radius}`);
  }
});

test("a copy of a stand holds its own copy of the item, and shares every shape", () => {
  const stand = new Stand(), flask = new ConicalFlask();
  flask.volume = 80;
  stand.hold(flask, 0.1);
  const copy = stand.clone(), shapes = (item: Stand) => meshes(item).map(({ geometry }) => geometry);
  assert.equal(shapes(copy).length, shapes(stand).length);
  const held = new Set(shapes(stand)), own = shapes(copy).filter((shape) => !held.has(shape));
  // The liquid is shaped for each vessel by itself.
  assert.ok(own.length <= 2, `${own.length} shapes of its own`);
  let other: ConicalFlask | undefined;
  copy.traverse((part) => { if (part instanceof ConicalFlask) other = part; });
  assert.ok(other && other !== flask);
  near(other.volume, 80);
  near(place(other).y, 0.1);
});

test("freeing a stand frees its clamps, and leaves what they hold alone", () => {
  const stand = new Stand(), flask = new ConicalFlask(), freed = new Set<unknown>();
  stand.hold(flask, 0.1);
  for (const { geometry } of meshes(stand)) geometry.addEventListener("dispose", () => freed.add(geometry));
  stand.dispose();
  const held = new Set<Object3D>(meshes(flask));
  for (const part of meshes(stand)) assert.equal(freed.has(part.geometry), !held.has(part));
});

test("a rack has room for its tubes, and stands them in its hollows", () => {
  for (const size of [20, 70, 100] as const) {
    const rack = new TestTubeRack(size), tubes = [0, 5].map(() => new TestTube(size));
    tubes.forEach((tube, i) => rack.hold(tube, i * 5));
    rack.updateWorldMatrix(true, true);
    const [left, right] = tubes.map(place);
    near(left.x, -right.x);
    for (const tube of tubes) {
      const at = new Vector3(), points = meshes(rack)[0].geometry.getAttribute("position"), rim = Math.max(...meshes(tube).map(({ geometry }) => {
        geometry.computeBoundingBox();
        return geometry.boundingBox!.max.x;
      }));
      let floor = Infinity, room = Infinity;
      for (let i = 0; i < points.count; i++) {
        at.fromBufferAttribute(points, i).sub(tube.position);
        const off = Math.hypot(at.x, at.z);
        if (off < 1e-6) floor = Math.min(floor, Math.abs(at.y));
        else if (at.y > 0.01) room = Math.min(room, off);
      }
      near(floor, 0);
      assert.ok(room > rim, `a rim of ${rim} in a hole of ${room}`);
    }
  }
});

test("a burner says where its flame stands, and keeps the gas between off and full", () => {
  const burner = new BunsenBurner();
  burner.position.set(1, 0.5, 0);
  near(burner.flame.x, 1);
  near(burner.flame.y, 0.655);
  near(new Box3().setFromObject(burner).max.y, burner.flame.y);
  burner.gas = 3;
  assert.equal(burner.gas, 1);
  assert.equal(burner.clone().gas, 1);
  burner.gas = -1;
  assert.equal(burner.gas, 0);
});

test("a burner fits under a tripod", () => {
  assert.ok(new BunsenBurner().flame.y + 0.03 < new Tripod().top);
});
