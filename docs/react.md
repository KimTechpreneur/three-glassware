# React Three Fiber

The kit has components for React Three Fiber. They are in the same package, under `three-glassware/react`.

```
npm install three-glassware three react react-dom @react-three/fiber
```

It works with React 18 and React Three Fiber 8, or React 19 and React Three Fiber 9.

## A beaker over a flask

```tsx
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { studio } from "three-glassware";
import { Beaker, Burette, ConicalFlask, Pour, useVessel } from "three-glassware/react";

/** Glass needs something to reflect. */
function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    scene.environment = studio(gl);
  }, [gl, scene]);
  return null;
}

export default function Bench() {
  const beaker = useRef<ComponentRef<typeof Beaker>>(null);
  const flask = useRef<ComponentRef<typeof ConicalFlask>>(null);
  const volume = useVessel(flask, (it) => Math.round(it.volume));

  return (
    <>
      <p>{volume} mL in the flask</p>
      <Canvas camera={{ position: [0.1, 0.12, 0.6], fov: 30, near: 0.01 }}>
        <Studio />
        <group position={[-0.03, -0.13, 0]}>
          <Beaker ref={beaker} defaultVolume={150} color="royalblue" position={[0.106, 0.208, 0]} rotation-z={1.6} />
          <ConicalFlask ref={flask} />
          <Pour from={beaker} to={flask} />
        </group>
      </Canvas>
    </>
  );
}
```

There is no `update` to call. The components do it in every frame. The surface swings too when you move a vessel.

The camera of a `Canvas` looks at the point 0, 0, 0. The group moves the bench down, so that the glass is in the middle of the picture.

## `volume` or `defaultVolume`

**`defaultVolume`** fills the vessel once. After that, pouring decides what is inside. This is what you want most of the time.

**`volume`** is written again each time the number you pass changes. Use it when your page decides, for example with a slider:

```tsx
export function Filled() {
  const [volume, setVolume] = useState(100);
  return (
    <>
      <input type="range" max={200} value={volume} onChange={(event) => setVolume(event.target.valueAsNumber)} />
      <Canvas camera={{ position: [0, 0.08, 0.25], fov: 30, near: 0.01 }}>
        <Studio />
        <Beaker volume={volume} color="teal" position-y={-0.04} />
      </Canvas>
    </>
  );
}
```

`color`, `open` and `reading` follow the same rule. In every case, pouring changes the liquid and does not render React.

## Show a number on the page

`useVessel` reads a vessel ten times a second, and renders again only when the value that you return changes. So round it. It works inside and outside the `Canvas`.

Do not pass its value back into `volume`. The vessel would follow the page while the page follows the vessel.

## Know when a drop lands

```tsx
export function Drips() {
  const burette = useRef<ComponentRef<typeof Burette>>(null);
  const flask = useRef<ComponentRef<typeof ConicalFlask>>(null);
  const [drops, setDrops] = useState(0);
  return (
    <>
      <p>{drops} drops</p>
      <Canvas camera={{ position: [0.1, 0.12, 0.7], fov: 30, near: 0.01 }}>
        <Studio />
        <group position-y={-0.15}>
          <Burette ref={burette} reading={0} open={0.05} color="crimson" position-y={0.17} />
          <ConicalFlask ref={flask} />
          <Pour from={burette} to={flask} onDrop={() => setDrops((count) => count + 1)} />
        </group>
      </Canvas>
    </>
  );
}
```

A vessel has `onEmpty`, which runs when the last of its liquid leaves.

## Sizes and other items

`args` holds what you would give to the class. This is a 600 mL beaker:

```tsx
export const Large = () => <Beaker args={[600]} defaultVolume={400} color="teal" />;
```

Every [item](items.md), piece of equipment and [effect](effects.md) has a component of the same name.

```tsx
import { ReagentBottle } from "three-glassware/react";

export const Shelf = () => <ReagentBottle args={[500]} closed defaultVolume={400} color="orange" />;
```

## Equipment and effects

`Held` puts what is inside it into the equipment around it. `at` is the height on a `Stand`, or the place in a `TestTubeRack`. On a stand without `at`, things stand on the plate.

```tsx
import { Bubbles, BunsenBurner, Flame, Held, RoundBottomFlask, Shade, Stand, Steam } from "three-glassware/react";

export function Boiling() {
  const stand = useRef<ComponentRef<typeof Stand>>(null);
  const flask = useRef<ComponentRef<typeof RoundBottomFlask>>(null);
  return (
    <>
      <Stand ref={stand}>
        <Held>
          <BunsenBurner gas={0.8}>
            <Flame position={[0, 0.155, 0]} gas={0.8} air={0.6} roof={flask} />
          </BunsenBurner>
        </Held>
        <Held at={0.21}>
          <RoundBottomFlask ref={flask} defaultVolume={140} />
        </Held>
      </Stand>
      <Bubbles vessel={flask} rate={0.8} />
      <Steam vessel={flask} rate={0.8} />
      <Shade vessel={stand} />
    </>
  );
}
```

## Your own glassware

```tsx
import { type Profile } from "three-glassware";
import { OpenVessel } from "three-glassware/react";

const inside: Profile = [[0, 0.002], [0.01, 0.002], [0.01, 0.1]];
const wall: Profile = [[0, 0], [0.012, 0], [0.012, 0.1], [0.01, 0.1], [0.01, 0.002], [0, 0.002]];

export const Tube = () => <OpenVessel args={[inside, wall]} defaultVolume={15} color="crimson" />;
```

[Your own glassware](your-own-glassware.md) explains the two outlines. `glassware(YourClass)` turns a class of your own into a component.

## Use the rest of the kit

A ref gives you the real object. `beaker.current` is the same `Beaker` as in the other guides, with `tip`, `outflow` and everything else.

If you use `frameloop="demand"`, a `Pour` moves only in the frames that something else asks for.
