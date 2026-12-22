import type { OpenVessel } from "three-glassware";

/** The tilt, in radians, at which a vessel starts to pour what it holds. */
export function pourAngle(vessel: OpenVessel) {
  const { rotation } = vessel, now = rotation.z;
  let still = 0, pours = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    rotation.z = (still + pours) / 2;
    if (vessel.outflow > 0) pours = rotation.z;
    else still = rotation.z;
  }
  rotation.z = now;
  return still;
}
