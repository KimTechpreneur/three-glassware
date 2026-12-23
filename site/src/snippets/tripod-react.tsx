declare const GAS: number;
// ---cut---
import {
  Beaker, BunsenBurner, Flame, Held, Tripod,
} from "three-glassware/react";

<>
  <Tripod>
    <Held>
      <Beaker
        defaultVolume={150}
        color="COLOUR"
      />
    </Held>
  </Tripod>
  <BunsenBurner gas={GAS}>
    <Flame
      position={[0, 0.155, 0]}
      gas={GAS}
      air={0.6}
      roof={0.06}
    />
  </BunsenBurner>
</>;
