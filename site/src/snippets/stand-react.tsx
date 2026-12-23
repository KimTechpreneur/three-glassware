declare const HEIGHT: number;
// ---cut---
import {
  Held, RoundBottomFlask, Stand,
} from "three-glassware/react";

<Stand>
  <Held at={HEIGHT}>
    <RoundBottomFlask
      defaultVolume={150}
      color="COLOUR"
    />
  </Held>
</Stand>;
