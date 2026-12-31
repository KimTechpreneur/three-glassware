import assert from "node:assert/strict";
import { test } from "node:test";
import { type Camera, type Group, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3, type WebGLRenderer } from "three";
import {
  Beaker, Burette, ConicalFlask, Dropper, Funnel, MeasuringCylinder, OpenVessel, PetriDish, Pipette, Precipitate, ReagentBottle, RoundBottomFlask, SeparatingFunnel, Shade, Solution, TestTube,
  VolumetricFlask, WatchGlass, type Plume, type Profile,
} from "../src/index.ts";
import { tints } from "../src/light.ts";
import { meniscus } from "../src/liquid.ts";
import { GLASS } from "../src/materials.ts";
import { levelOf } from "../src/volume.ts";

const near = (got: number, want: number, within: number) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);

/** Does what the renderer does before it draws a shade. */
function drawn(shade: Shade, vessel: Beaker) {
  shade.updateMatrixWorld();
  vessel.updateMatrixWorld();
  shade.onBeforeRender({} as WebGLRenderer, new Scene(), {} as Camera, shade.geometry, shade.material, {} as Group);
  const { elements: e } = shade.matrixWorld;
  return { x: e[12], y: e[13], z: e[14], radius: e[0], strength: shade.material.uniforms.uNear.value as number };
}

for (const Item of [
  Beaker, ConicalFlask, Burette, Pipette, TestTube, MeasuringCylinder, VolumetricFlask, RoundBottomFlask, Funnel, SeparatingFunnel, PetriDish, WatchGlass, ReagentBottle, Dropper,
]) test(`liquid never pokes out of a ${Item.name}`, () => {
  const item = new Item(), glass: Mesh[] = [], liquid: Mesh[] = [];
  item.updateMatrixWorld(true);
  item.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    if (part.material === GLASS.back) glass.push(part);
    else if (part.material.defines?.TRACED !== undefined) liquid.push(part);
  });
  assert.ok(glass.length && liquid.length);
  const points = liquid[0].geometry.getAttribute("position"), at = new Vector3(), out = new Vector3(), up = new Vector3(0, 1, 0);
  for (let i = 0; i < points.count; i++) {
    out.copy(at.fromBufferAttribute(points, i)).setY(0);
    if (out.length() < 1e-6) continue;
    // A hair higher and to the side, so that no ray runs along a seam or the open tip.
    at.y += 1e-5;
    const [hit] = new Raycaster(at, out.normalize().applyAxisAngle(up, 0.01)).intersectObjects(glass, false);
    assert.ok(hit, `no glass outside a point ${at.y} up and ${Math.hypot(at.x, at.z)} out`);
  }
});

const ODD: Record<string, Profile> = {
  "a bore thinner than the cut corner": [[0, 0], [0.001, 0], [0.001, 0.05]],
  "a wall that starts with a short step": [[0, 0], [0.03, 0], [0.031, 0.0005], [0.031, 0.08]],
  "nothing but a floor": [[0, 0], [0.03, 0]],
};
for (const [what, inside] of Object.entries(ODD)) test(`liquid keeps to ${what}`, () => {
  const top = inside[inside.length - 1][1], widest = Math.max(...inside.map(([radius]) => radius)) + 0.00071;
  new OpenVessel(inside, inside).traverse((part) => {
    if (!(part instanceof Mesh) || part.material.defines?.TRACED === undefined) return;
    for (const { x, y } of part.geometry.parameters.points) assert.ok(x >= 0 && x <= widest && y >= 0 && y <= top, `a point ${y} up and ${x} out`);
  });
});

test("liquid keeps a rounded floor as it is, and has a sharp one cut", () => {
  const corners = (inside: Profile) => {
    let found = 0;
    new OpenVessel(inside, inside).traverse((part) => {
      if (part instanceof Mesh && part.material.defines?.TRACED !== undefined) found = part.geometry.parameters.points.length;
    });
    return found;
  };
  // The closed top adds one point, and a cut corner one more.
  assert.equal(corners([[0, 0], [0.03, 0], [0.033, 0.001], [0.035, 0.004], [0.035, 0.08]]), 6);
  assert.equal(corners([[0, 0], [0.03, 0], [0.03, 0.08]]), 5);
});

test("liquid fills the lip of its glass, and stays round in glass without one", () => {
  const lipOf = (vessel: OpenVessel) => vessel["liquid"]["uniforms"].uLip.value.toArray(), beaker = new Beaker(), { length, depth, halfWidth } = beaker["lip"]!;
  assert.deepEqual(lipOf(beaker), [length, beaker["rim"][1] - depth, depth, 1 - Math.cos(halfWidth)]);
  assert.equal(lipOf(new ConicalFlask())[0], 0);
});

test("water climbs glass as high as weight and surface tension let it", () => {
  // Heights in mm from solving the balance of the two over the whole surface (Young, Laplace), for glass that is fully wet.
  for (const [radius, height] of [[2, 1.8], [4, 2.93], [5.5, 3.43], [8, 3.88], [13, 4.11]]) near(meniscus(radius / 1000) * 1000, height, 0.02 * height);
  assert.equal(meniscus(0.034), 0);
});

test("the lowest point of a curved surface is at the level, and the edge stays in the glass", () => {
  const surface = (vessel: Beaker | Burette | TestTube, volume: number, tilt = 0) => {
    vessel.rotation.z = tilt;
    vessel.volume = volume;
    vessel["settle"]();
    const { uPoint, uCurve } = vessel["liquid"]["uniforms"];
    near(uPoint.value.y, vessel.level, 1e-9);
    return uCurve.value.z;
  };
  assert.ok(surface(new Burette(), 30) > 0.003);
  assert.ok(surface(new TestTube(), 10) > 0.003);
  assert.equal(surface(new Beaker(), 100), 0);
  assert.equal(surface(new TestTube(), 10, 1.2), 0);
  const tube = new TestTube(), full = surface(tube, 0.99 * tube.capacity);
  assert.ok(full > 0 && tube.level + full <= tube.brim + 1e-9);
});

test("marks know the liquid behind them, and that an empty vessel has none", () => {
  const beaker = new Beaker(), { uPoint, uLiquid } = beaker["liquid"].surface;
  beaker.position.y = -1;
  assert.ok(uPoint.value.y < -1000, "before there is any");
  beaker.volume = 100;
  beaker.color.set("crimson");
  beaker["settle"]();
  assert.ok(Math.abs(uPoint.value.y - beaker.level) < 1e-9);
  assert.equal(uLiquid.value, beaker.color);
  beaker.volume = 0;
  assert.ok(uPoint.value.y < -1000, "after the last drop");
});

test("a line has one tone and so has its number, each by what is behind its own middle", () => {
  const beaker = new Beaker(), marks = new Map<string, { hearts: Set<string>; middle: number; angles: number[] }>();
  beaker.traverse((part) => {
    if (!(part instanceof Mesh) || !part.geometry.getAttribute("heart")) return;
    const { heart, ink, position } = part.geometry.attributes;
    for (let i = 0; i < heart.count; i++) {
      const key = `${heart.getY(i).toFixed(5)} ${ink.getZ(i) > 0 ? "number" : "line"}`;
      const mark = marks.get(key) ?? { hearts: new Set(), middle: Math.atan2(heart.getX(i), heart.getZ(i)), angles: [] };
      mark.hearts.add([heart.getX(i), heart.getZ(i), heart.getW(i)].map((value) => value.toFixed(5)).join());
      mark.angles.push(Math.atan2(position.getX(i), position.getZ(i)));
      marks.set(key, mark);
      assert.ok(heart.getW(i) >= ink.getZ(i) / 2 - 1e-9);
    }
  });
  // Four lines with a number each, and the size.
  assert.equal(marks.size, 9);
  for (const { hearts, middle, angles } of marks.values()) {
    assert.equal(hearts.size, 1);
    near(middle, (Math.min(...angles) + Math.max(...angles)) / 2, 0.03);
  }
});

test("a shade stays on the bench under its vessel and fades as the vessel is lifted", () => {
  const beaker = new Beaker(), shade = new Shade(beaker);
  shade.position.y = 0.5;
  beaker.position.set(0.2, 0.5, -0.1);
  const standing = drawn(shade, beaker);
  near(standing.x, 0.2, 1e-9);
  near(standing.y, 0.5, 1e-9);
  near(standing.z, -0.1, 1e-9);
  near(standing.strength, 1, 1e-9);
  assert.ok(standing.radius > 0.025 && standing.radius < 0.045);
  beaker.position.y = 0.7;
  const lifted = drawn(shade, beaker);
  near(lifted.y, 0.5, 1e-9);
  assert.ok(lifted.strength < 0.05);
});

test("light is gathered behind a tall glass and not behind a flat dish", () => {
  const tall = (vessel: Beaker | PetriDish) => new Shade(vessel).material.uniforms.uTall.value;
  assert.equal(tall(new Beaker()), 1);
  assert.equal(tall(new PetriDish()), 0);
});

test("a shade goes away with its vessel", () => {
  const beaker = new Beaker(), shade = new Shade(beaker), scene = new Scene();
  scene.add(beaker, shade);
  beaker.dispose();
  assert.ok(!shade.parent);
});

test("tints multiply what is behind, except on a see-through page", () => {
  const material = new MeshBasicMaterial(), scene = new Scene();
  const source = (alpha: number) => {
    material.onBeforeRender({ getClearAlpha: () => alpha } as WebGLRenderer, scene, {} as Camera, new Mesh().geometry, new Mesh(), {} as Group);
    return material.blendSrc;
  };
  tints(material);
  assert.notEqual(source(1), source(0));
});

test("a plume is not drawn where milk hides it", () => {
  const shows = (strong: number) => {
    const vessel = new Beaker(), solid = new Precipitate(vessel);
    vessel.contents = new Solution({ AgNO3: strong }, 50);
    solid.update(1 / 60);
    vessel.receive(50, undefined, new Solution({ NaCl: strong }, 50));
    for (let i = 0; i < 180; i++) solid.update(1 / 60);
    const plume = solid.children[0] as Plume;
    assert.ok(plume.visible, "the plume is over");
    return plume.material.visible;
  };
  assert.equal(shows(0.01), true);
  assert.equal(shows(0.1), false);
});

test("marks know how high solids stand in front of which they are read", () => {
  const vessel = new Beaker(), solid = new Precipitate(vessel), { uMilk, uGrains } = vessel["liquid"].surface;
  vessel.contents = new Solution({ AgNO3: 0.1 }, 50);
  solid.update(1 / 60);
  assert.ok(uMilk.value < -1, "clear liquid counts as milk");
  vessel.receive(50, undefined, new Solution({ NaCl: 0.1 }, 50));
  const wait = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) solid.update(1 / 60); };
  wait(3);
  near(uMilk.value, 0, 0.003);
  assert.equal(uGrains.value, solid.color);
  wait(40);
  near(uMilk.value, levelOf(vessel["inside"], solid.amount) - levelOf(vessel["inside"], 100), 0.001);
});

test("light is followed up to the mouth and on", () => {
  for (const vessel of [
    new Beaker(), new Burette(), new ConicalFlask(), new Dropper(), new Funnel(), new MeasuringCylinder(), new PetriDish(), new Pipette(), new ReagentBottle(), new RoundBottomFlask(),
    new SeparatingFunnel(), new TestTube(), new VolumetricFlask(), new WatchGlass(60), new WatchGlass(), new WatchGlass(100),
  ]) {
    const { uOutline, uPoints } = vessel["liquid"]["uniforms"], [end, ...under] = uOutline.value.slice(0, uPoints.value).map(({ y }) => y).reverse();
    assert.ok(end > Math.max(...under), vessel.constructor.name);
  }
});
