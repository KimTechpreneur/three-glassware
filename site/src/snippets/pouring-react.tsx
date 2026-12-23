declare const VOLUME: number, TILT: number, LEFT: number, HIGH: number;
// ---cut---
import { useRef, type ComponentRef } from "react";
import {
  Beaker, ConicalFlask, Pour,
} from "three-glassware/react";

export function Scene() {
  const beaker =
    useRef<ComponentRef<typeof Beaker>>(null);
  const flask =
    useRef<ComponentRef<typeof ConicalFlask>>(null);
  return (
    <>
      <Beaker
        ref={beaker}
        defaultVolume={VOLUME}
        color="COLOUR"
        position={[LEFT, HIGH, 0]}
        rotation={[0, 0, TILT]}
      />
      <ConicalFlask ref={flask} />
      <Pour from={beaker} to={flask} />
    </>
  );
}
