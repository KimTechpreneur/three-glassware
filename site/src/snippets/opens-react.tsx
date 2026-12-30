declare const ARGS: 250, VOLUME: number, CLOSED: boolean, OPEN: number;
// ---cut---
import { SeparatingFunnel } from "three-glassware/react";

<SeparatingFunnel
  args={[ARGS]}
  defaultVolume={VOLUME}
  color="COLOUR"
  closed={CLOSED}
  open={OPEN}
/>;
