declare const OPEN: number;
// ---cut---
import {
  useRef, useState, type ComponentRef,
} from "react";
import { Solution } from "three-glassware";
import {
  Beaker, Burette, Pour, Precipitate,
} from "three-glassware/react";

export function Cloud() {
  const silver =
    useRef<ComponentRef<typeof Beaker>>(null);
  const salt =
    useRef<ComponentRef<typeof Burette>>(null);
  const [ag] = useState(
    () => new Solution({ AgNO3: 0.1 }, 100),
  );
  const [cl] = useState(
    () => new Solution({ NaCl: 0.1 }, 50),
  );
  return (
    <>
      <Beaker ref={silver} contents={ag} />
      <Burette
        ref={salt}
        contents={cl}
        open={OPEN}
        position={[0, 0.11, 0]}
      />
      <Pour from={salt} to={silver} />
      <Precipitate vessel={silver} />
    </>
  );
}
