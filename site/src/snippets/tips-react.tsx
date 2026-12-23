declare const ARGS: 250, VOLUME: number, CLOSED: boolean, TILT: number;
// ---cut---
import { ReagentBottle } from "three-glassware";
import { glassware } from "three-glassware/react";

const Bottle = glassware(ReagentBottle);

<Bottle
  args={[ARGS]}
  volume={VOLUME}
  color="COLOUR"
  closed={CLOSED}
  rotation={[0, 0, TILT]}
/>;
