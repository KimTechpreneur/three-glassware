declare const READING: number, OPEN: number, LIFT: number;
// ---cut---
import { useRef, type ComponentRef } from "react";
import {
  Burette, ConicalFlask, Pour,
} from "three-glassware/react";

export function Drops() {
  const burette =
    useRef<ComponentRef<typeof Burette>>(null);
  const flask =
    useRef<ComponentRef<typeof ConicalFlask>>(null);
  return (
    <>
      <Burette
        ref={burette}
        reading={READING}
        color="COLOUR"
        open={OPEN}
        position={[0, LIFT, 0]}
      />
      <ConicalFlask ref={flask} />
      <Pour from={burette} to={flask} />
    </>
  );
}
