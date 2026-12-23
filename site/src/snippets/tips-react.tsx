declare const ARGS: 250, VOLUME: number, CLOSED: boolean, TILT: number;
// ---cut---
import { ReagentBottle } from "three-glassware/react";

<ReagentBottle
  args={[ARGS]}
  defaultVolume={VOLUME}
  color="COLOUR"
  closed={CLOSED}
  rotation={[0, 0, TILT]}
/>;
