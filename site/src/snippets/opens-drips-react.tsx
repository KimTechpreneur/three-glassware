declare const ARGS: 250, VOLUME: number, OPEN: number, LIFT: number;
// ---cut---
import { useRef, type ComponentRef } from "react";
import {
  ConicalFlask, Pour, SeparatingFunnel,
} from "three-glassware/react";

export function Drops() {
  const funnel =
    useRef<ComponentRef<typeof SeparatingFunnel>>(null);
  const flask =
    useRef<ComponentRef<typeof ConicalFlask>>(null);
  return (
    <>
      <SeparatingFunnel
        ref={funnel}
        args={[ARGS]}
        defaultVolume={VOLUME}
        color="COLOUR"
        open={OPEN}
        position={[0, LIFT, 0]}
      />
      <ConicalFlask ref={flask} />
      <Pour from={funnel} to={flask} />
    </>
  );
}
