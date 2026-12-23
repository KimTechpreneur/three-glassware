declare const RATE: number;
// ---cut---
import { useRef, type ComponentRef } from "react";
import { Beaker, Bubbles } from "three-glassware/react";

export function Hot() {
  const beaker =
    useRef<ComponentRef<typeof Beaker>>(null);
  return (
    <>
      <Beaker
        ref={beaker}
        defaultVolume={170}
        color="COLOUR"
      />
      <Bubbles vessel={beaker} rate={RATE} />
    </>
  );
}
