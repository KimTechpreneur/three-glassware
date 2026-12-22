declare const VOLUME: number, TILT: number;
// ---cut---
import { ConicalFlask } from "three-glassware/react";

<ConicalFlask volume={VOLUME} color="COLOUR" rotation={[0, 0, TILT]} />;
