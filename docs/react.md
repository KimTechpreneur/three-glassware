# React Three Fiber

The kit has components for React Three Fiber. They are in the same package, under `three-glassware/react`. They work with React 18 and React Three Fiber 8, or React 19 and React Three Fiber 9.

## 1. Make a page

```
npm create vite@latest bench -- --template react-ts
cd bench
npm install three three-glassware @react-three/fiber
npm install --save-dev @types/three
```

If the first command asks whether to start the page now, say no.

## 2. An empty room

Make a new file, `src/Room.tsx`, and copy this into it. Every sample on this page uses it.

```tsx
import { useEffect, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import { studio } from "three-glassware";

function Studio() {
  const { camera, gl, scene } = useThree();
  useEffect(() => {
    // Glass needs something to reflect.
    scene.environment = studio(gl);
    camera.lookAt(0.025, 0.12, 0);
  }, [camera, gl, scene]);
  return null;
}

/** A canvas with a height, a light and a view of the bench. A `zoom` below 1 shows more. */
export function Room({ zoom = 1, children }: { zoom?: number; children: ReactNode }) {
  return (
    <div style={{ height: 480 }}>
      <Canvas dpr={[1, 1.5]} gl={{ toneMapping: NeutralToneMapping }} camera={{ position: [0.1, 0.23, 0.55], fov: 30, near: 0.01, zoom }}>
        <Studio />
        {children}
      </Canvas>
    </div>
  );
}
```

A `Canvas` is as tall as the element around it. Without the `div` and its height you get a strip of 150 pixels.

## 3. A beaker over a flask

Replace everything in `src/App.tsx` with this, and run `npm run dev`. The samples after it are whole files too, so each one takes the place of the last.

```tsx
import { useRef, useState, type ComponentRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour, Shade, useVessel } from "three-glassware/react";
import { Room } from "./Room.tsx";

type Flask = ComponentRef<typeof ConicalFlask>;

/** The lip stays here, over the mouth of the flask. */
const LIP = new Vector3(0.012, 0.16, 0);

function Bench({ tilt, flask }: { tilt: number; flask: RefObject<Flask | null> }) {
  const beaker = useRef<ComponentRef<typeof Beaker>>(null);
  useFrame(() => beaker.current?.tip(tilt, LIP));
  return (
    <>
      <Beaker ref={beaker} defaultVolume={150} color="darkorange" />
      <ConicalFlask ref={flask} />
      <Pour from={beaker} to={flask} />
      <Shade vessel={flask} />
    </>
  );
}

export default function App() {
  const flask = useRef<Flask>(null);
  const [tilt, setTilt] = useState(0.3);
  const volume = useVessel(flask, (it) => Math.round(it.volume));
  return (
    <>
      <label>
        Tilt <input type="range" min={0.3} max={1.6} step={0.01} value={tilt} onChange={(event) => setTilt(event.target.valueAsNumber)} />
      </label>
      <p>{volume} mL in the flask</p>
      <Room>
        <Bench tilt={tilt} flask={flask} />
      </Room>
    </>
  );
}
```

Move the slider. The beaker pours from 54 degrees, about halfway. Stop there, and the pour ends when the liquid is below the lip.

There is no `update` to call. The components do it in every frame. The surface also swings when you move a vessel.

A ref gives you the real object. `beaker.current` is the same `Beaker` as in the other guides, with `tip`, `outflow` and everything else.

## `volume` or `defaultVolume`

**`defaultVolume`** fills the vessel once. After that, pouring decides what is inside. This is what you want most of the time.

**`volume`** is written again each time the number you pass changes. Use it when your page decides, for example with a slider:

```tsx
import { useState } from "react";
import { Beaker } from "three-glassware/react";
import { Room } from "./Room.tsx";

export default function App() {
  const [volume, setVolume] = useState(100);
  return (
    <>
      <label>
        Volume <input type="range" max={200} value={volume} onChange={(event) => setVolume(event.target.valueAsNumber)} />
      </label>
      <Room>
        <Beaker volume={volume} color="teal" />
      </Room>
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
import { useRef, useState, type ComponentRef } from "react";
import { Burette, ConicalFlask, Pour } from "three-glassware/react";
import { Room } from "./Room.tsx";

export default function App() {
  const burette = useRef<ComponentRef<typeof Burette>>(null);
  const flask = useRef<ComponentRef<typeof ConicalFlask>>(null);
  const [drops, setDrops] = useState(0);
  return (
    <>
      <p>{drops} drops</p>
      <Room>
        <Burette ref={burette} reading={0} open={0.05} color="crimson" position-y={0.17} />
        <ConicalFlask ref={flask} />
        <Pour from={burette} to={flask} onDrop={() => setDrops((count) => count + 1)} />
      </Room>
    </>
  );
}
```

A vessel has `onEmpty`, which runs when the last of its liquid leaves.

## Sizes and other items

Every [item](items.md), piece of equipment and [effect](effects.md) has a component of the same name. `args` holds what you would give to the class:

```tsx
import { Beaker, ReagentBottle } from "three-glassware/react";
import { Room } from "./Room.tsx";

export default function App() {
  return (
    <Room zoom={0.8}>
      <Beaker args={[600]} defaultVolume={400} color="teal" position-x={-0.05} />
      <ReagentBottle args={[500]} closed defaultVolume={400} color="orange" position-x={0.09} />
    </Room>
  );
}
```

## Equipment and effects

`Held` puts what is inside it into the equipment around it. `at` is the height on a `Stand`, or the place in a `TestTubeRack`. On a stand without `at`, things stand on the plate.

```tsx
import { useRef, type ComponentRef } from "react";
import { Bubbles, BunsenBurner, Flame, Held, RoundBottomFlask, Shade, Stand, Steam } from "three-glassware/react";
import { Room } from "./Room.tsx";

export default function App() {
  const stand = useRef<ComponentRef<typeof Stand>>(null);
  const flask = useRef<ComponentRef<typeof RoundBottomFlask>>(null);
  return (
    <Room zoom={0.55}>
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
    </Room>
  );
}
```

## Your own glassware

```tsx
import { type Profile } from "three-glassware";
import { OpenVessel } from "three-glassware/react";
import { Room } from "./Room.tsx";

const inside: Profile = [[0, 0.002], [0.01, 0.002], [0.01, 0.1]];
const wall: Profile = [[0, 0], [0.012, 0], [0.012, 0.1], [0.01, 0.1], [0.01, 0.002], [0, 0.002]];

export default function App() {
  return (
    <Room>
      <OpenVessel args={[inside, wall]} defaultVolume={15} color="crimson" />
    </Room>
  );
}
```

[Your own glassware](your-own-glassware.md) explains the two outlines. `glassware(YourClass)` turns a class of your own into a component.

## Draw only when needed

If you use `frameloop="demand"`, a `Pour` moves only in the frames that something else asks for.
