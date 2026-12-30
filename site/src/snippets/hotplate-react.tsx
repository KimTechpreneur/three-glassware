declare const HEAT: number, STIR: number;
// ---cut---
import {
  Beaker, Held, Hotplate,
} from "three-glassware/react";

<Hotplate heat={HEAT} stir={STIR}>
  <Held>
    <Beaker
      defaultVolume={150}
      color="COLOUR"
    />
  </Held>
</Hotplate>;
