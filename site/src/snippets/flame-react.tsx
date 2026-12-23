declare const GAS: number, AIR: number;
// ---cut---
import {
  BunsenBurner, Flame,
} from "three-glassware/react";

<BunsenBurner gas={GAS}>
  <Flame
    position={[0, 0.155, 0]}
    gas={GAS}
    air={AIR}
  />
</BunsenBurner>;
