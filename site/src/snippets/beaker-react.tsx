declare const ARGS: 250, VOLUME: number, TILT: number;
// ---cut---
import { Beaker } from "three-glassware/react";

<Beaker
  args={[ARGS]}
  volume={VOLUME}
  color="COLOUR"
  rotation={[0, 0, TILT]}
/>;
