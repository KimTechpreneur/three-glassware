declare const VOLUME: number, TILT: number;
// ---cut---
import { Beaker } from "three-glassware/react";

<Beaker volume={VOLUME} color="COLOUR" rotation={[0, 0, TILT]} />;
