import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Box3, CylinderGeometry, Mesh, Object3D, Scene, Vector3, type BufferGeometry, type Camera, type DataTexture, type Group, type MeshStandardMaterial, type WebGLRenderer,
} from "three";
import { Beaker, BunsenBurner, Burette, ConicalFlask, Hotplate, RoundBottomFlask, Shade, Stand, TestTube, TestTubeRack, Tripod } from "../src/index.ts";
import { meet } from "../src/gear/gear.ts";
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

test("gear stays light, with few meshes and at most 7000 triangles", () => {
  for (const gear of [new Stand(), new TestTubeRack(), new Tripod(), new BunsenBurner(), new Hotplate()]) {
    const parts = meshes(gear), triangles = parts.reduce((sum, { geometry }) => sum + geometry.index!.count / 3, 0);
    assert.ok(parts.length <= 9 && triangles <= 7000, `${gear.constructor.name} has ${triangles} triangles in ${parts.length} meshes`);
  }
});

test("gear stands on the bench, and carries things on its top", () => {
  for (const gear of [new Stand(), new TestTubeRack(), new Tripod(), new BunsenBurner(), new Hotplate()]) near(new Box3().setFromObject(gear).min.y, 0, 2e-4);
  for (const gear of [new Tripod(), new Hotplate()]) {
    const flask = new ConicalFlask();
    gear.hold(flask);
    near(place(flask).y, gear.top);
  }
  near(new Box3().setFromObject(new Tripod()).max.y, new Tripod().top);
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

test("every hole of a rack is open down to the hollow under it", () => {
  for (const [size, radius] of [[20, 0.011], [70, 0.0165], [100, 0.0195]] as const) for (let place = 0; place < 6; place++) {
    const rack = new TestTubeRack(size), spot = new Object3D();
    rack.hold(spot, place);
    const { x, y, z } = spot.position;
    for (let turn = 0; turn < 12; turn++) {
      const at = [x + 0.85 * radius * Math.cos(turn), z + 0.85 * radius * Math.sin(turn)], [first] = meet(rack, new Vector3(at[0], 0.2, at[1]), new Vector3(at[0], 0, at[1]));
      assert.ok(0.2 - first < y + 0.006, `hole ${place} for ${size} mL is shut at ${0.2 - first}`);
    }
  }
});

test("a clamp for a tall item stays on the rod", () => {
  const stand = new Stand(), rod = new Box3().setFromObject(stand).max.y, burette = new Burette();
  assert.ok(stand.hold(burette, 0.27).position.y < rod - 0.013);
  near(place(burette).y, 0.27);
});

test("a clamp closes on thin things too", () => {
  for (const radius of [0.0005, 0.0015, 0.003, 0.0045]) {
    const clamp = new Stand().hold(new Mesh(new CylinderGeometry(radius, radius, 0.2)), 0.3, 0);
    for (const { geometry } of meshes(clamp)) assert.ok(geometry.getAttribute("position").array.every(Number.isFinite), `${radius}`);
  }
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

const barIn = (item: Object3D) => item.getObjectByName("stirring bar");

test("a stirring bar lies inside the glass, on a flat floor or a round one", () => {
  for (const item of [new Beaker(50), new Beaker(), new Beaker(1000), new ConicalFlask(), new RoundBottomFlask(100), new RoundBottomFlask(2000)]) {
    const plate = new Hotplate(), at = new Vector3();
    plate.position.y = 0.8;
    plate.hold(item);
    plate.updateWorldMatrix(true, true);
    const [bar] = meshes(barIn(item)!), points = bar.geometry.getAttribute("position");
    let lowest = Infinity;
    for (let i = 0; i < points.count; i++) {
      assert.ok(item.catches(at.fromBufferAttribute(points, i).applyMatrix4(bar.matrixWorld)), `outside ${item.constructor.name} ${item.size}`);
      lowest = Math.min(lowest, at.y);
    }
    assert.ok(lowest - item.level < 0.0025, `${lowest - item.level} above the floor`);
  }
});

test("a tube too narrow for the bar gets none, and the bar moves on with the next item", () => {
  const plate = new Hotplate(), tube = new TestTube(), first = new Beaker(), second = new Beaker();
  plate.hold(tube);
  assert.ok(!barIn(tube));
  plate.hold(first);
  assert.ok(barIn(first));
  plate.hold(second);
  assert.ok(barIn(second) && !barIn(first));
});

test("a hotplate turns its bar at the speed it is set to", () => {
  const plate = new Hotplate(), beaker = new Beaker();
  plate.hold(beaker);
  plate.stir = 0.5;
  plate.update(0.01);
  near(barIn(beaker)!.rotation.y, -0.5 * 25 * 2 * Math.PI * 0.01);
  const copy = plate.clone(), before = barIn(beaker)!.rotation.y;
  copy.update(0.01);
  near(barIn(beaker)!.rotation.y, before);
  near(barIn(copy)!.rotation.y, 2 * before);
});

test("each hotplate lights its own lamp", () => {
  const cold = new Hotplate(), hot = new Hotplate(), glow = (plate: Hotplate) => (plate.getObjectByName("lamp") as Mesh<BufferGeometry, MeshStandardMaterial>).material.emissiveIntensity;
  hot.heat = 7;
  assert.equal(hot.heat, 1);
  assert.ok(glow(hot) > 1 && glow(cold) === 0);
  assert.ok(glow(hot.clone()) > 1);
});

test("a tap, valve or knob set to something that is not a number is shut", () => {
  const burette = new Burette(), burner = new BunsenBurner(), hotplate = new Hotplate();
  burette.open = burner.gas = hotplate.heat = hotplate.stir = NaN;
  assert.deepEqual([burette.open, burner.gas, hotplate.heat, hotplate.stir], [0, 0, 0, 0]);
});

/** Does what the renderer does before it draws a shade. */
function drawn(scene: Scene, shade: Shade) {
  scene.updateMatrixWorld();
  shade.onBeforeRender({} as WebGLRenderer, scene, {} as Camera, shade.geometry, shade.material, {} as Group);
}

/** A world point as the shade sees it, in the place where it was last drawn. */
const within = (shade: Shade, point: Vector3) => point.applyMatrix4(shade.matrixWorld.clone().invert());

/** How much light from the lamp a shade keeps off at a place on the bench, from 0 to 1. */
function dark(shade: Shade, x: number, z: number) {
  const { data, width } = (shade.material.uniforms.uLight.value as DataTexture).image, at = within(shade, new Vector3(x, 0, z)).multiplyScalar(1 / 8).addScalar(0.5);
  return (data as Uint8Array)[2 * (Math.floor(at.z * width) * width + Math.floor(at.x * width))] / 255;
}

test("the shadow of gear falls away from the lamp, however the gear is turned", () => {
  for (const turn of [0, 0.8, 2.5, -1.6]) {
    const burner = new BunsenBurner(), shade = new Shade(burner), scene = new Scene().add(burner, shade);
    burner.position.set(0.3, 0, -0.2);
    burner.rotation.y = turn;
    drawn(scene, shade);
    // Along the light and against it, 15 mm outside the foot. Its hose tail and valve reach further, but are too high to matter there.
    const beside = (side: number) => dark(shade, 0.3 + side * 0.86 * 0.057, -0.2 + side * 0.51 * 0.057);
    assert.ok(beside(1) > 0.25 && beside(-1) < 0.02, `${beside(1)} and ${beside(-1)} at ${turn}`);
  }
});

test("a tripod shades the bench at its three feet, and not between them", () => {
  const tripod = new Tripod(), shade = new Shade(tripod), scene = new Scene().add(tripod, shade);
  drawn(scene, shade);
  for (const turn of [0.5, 0.5 + 2 / 3, 0.5 + 4 / 3]) assert.ok(dark(shade, 0.084 * Math.cos(turn * Math.PI) + 0.004, 0.002 - 0.084 * Math.sin(turn * Math.PI)) > 0.4);
  assert.equal(dark(shade, 0, 0), 0);
});

test("the shade of gear fades as it is lifted, and goes away with it", () => {
  const rack = new TestTubeRack(), shade = new Shade(rack), scene = new Scene().add(rack, shade);
  rack.position.y = 0.2;
  drawn(scene, shade);
  near(shade.matrixWorld.elements[13], 0);
  assert.ok(shade.material.uniforms.uNear.value < 0.05);
  rack.dispose();
  assert.ok(!shade.parent);
});

test("a vessel shades the surface of the gear it stands on, up to its edges", () => {
  for (const [gear, wide, deep] of [[new Stand(), 0.13, 0.21], [new Tripod(), 0.15, 0.15], [new Hotplate(), 0.18, 0.18], [new TestTubeRack(), 0.228, 0.064]] as const) {
    const flask = new ConicalFlask(), shade = new Shade(flask), scene = new Scene().add(gear, shade);
    gear.position.set(0.4, 0.1, 0.2);
    gear.rotation.y = 0.7;
    shade.position.y = 0.1;
    gear.add(flask);
    flask.position.y = gear.top;
    const height = () => (drawn(scene, shade), shade.matrixWorld.elements[13]);
    near(height(), 0.1 + gear.top, 3e-4);
    near(shade.material.uniforms.uNear.value, 1, 1e-3);
    // One corner of the surface is one corner of what is drawn.
    const { x, y: z } = gear.surface.max, corner = within(shade, gear.localToWorld(new Vector3(x, gear.top, z))).applyMatrix4(shade.material.uniforms.uEdge.value);
    near(corner.x, 1, 1e-3);
    near(corner.z, 1, 1e-3);
    near(gear.surface.max.x - gear.surface.min.x, wide);
    near(z - gear.surface.min.y, deep);
    // Beside the surface, and off the gear, it is on the bench again.
    flask.position.x = 0.3;
    near(height(), 0.1);
    scene.attach(flask);
    near(height(), 0.1);
  }
});
