declare const ARGS: 250, VOLUME: number, OPEN: number;
// ---cut---
import { SeparatingFunnel } from "three-glassware";
import { glassware } from "three-glassware/react";

const TapFunnel = glassware(SeparatingFunnel);

<TapFunnel
  args={[ARGS]}
  volume={VOLUME}
  color="COLOUR"
  open={OPEN}
/>;
