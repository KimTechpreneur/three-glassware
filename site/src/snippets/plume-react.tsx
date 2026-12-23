declare const SQUEEZE: number;
// ---cut---
import { useRef, type ComponentRef } from "react";
import {
  Beaker, Dropper, Plume, Pour,
} from "three-glassware/react";

export function Drops() {
  const water =
    useRef<ComponentRef<typeof Beaker>>(null);
  const dropper =
    useRef<ComponentRef<typeof Dropper>>(null);
  return (
    <>
      <Beaker ref={water} defaultVolume={170} />
      <Dropper
        ref={dropper}
        defaultVolume={1.5}
        color="COLOUR"
        open={SQUEEZE}
        position={[0, 0.11, 0]}
      />
      <Pour from={dropper} to={water} />
      <Plume vessel={water} from={dropper} />
    </>
  );
}
