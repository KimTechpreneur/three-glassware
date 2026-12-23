import { Pour, type OpenVessel, type Vessel } from "three-glassware";

/** The tilt, in radians, at which a vessel lets out more than `flow` mL a second. */
export function pourAngle(vessel: OpenVessel, flow = 0) {
  const { rotation } = vessel, now = rotation.z;
  let still = 0, pours = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    rotation.z = (still + pours) / 2;
    if (vessel.outflow > flow) pours = rotation.z;
    else still = rotation.z;
  }
  rotation.z = now;
  return still;
}

/** Joins two vessels. The kit shows the liquid that runs over as large balls until some has, so that part stays out of sight. */
export function join(from: Vessel, to: Vessel) {
  const pour = new Pour(from, to);
  pour.children[1].visible = false;
  return pour;
}
