import type { OpenVessel } from "three-glassware";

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
