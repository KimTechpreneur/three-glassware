// Compiles the published types the way a user's project would, with the installed version of Three.js.
import { Beaker, Pour, ConicalFlask, type Vessel } from "three-glassware";

const flask: Vessel = new ConicalFlask();
new Pour(new Beaker(), flask).update(0);
