/** Gravity in m/s². */
export const GRAVITY = 9.81;
/** Surface tension of water over its density, in m³/s². */
export const TENSION = 7.28e-5;
/** Kinematic viscosity of water, in m²/s. */
export const VISCOSITY = 1e-6;

/**
 * How high water stands at the glass of a tube of this radius, over the lowest point of its surface, both in metres. Within 2% of the balance
 * between weight and surface tension, up to a radius of 15 mm. In wider glass the middle is flat, and it fades out.
 */
export const meniscus = (radius: number) => ((0.0044 * radius) / Math.hypot(0.0044, radius)) * Math.min(1, Math.max(0, (0.02 - radius) / 0.005));

/** Radius in metres of a ball of `cm3`. */
export const ballRadius = (cm3: number) => Math.cbrt((3e-6 * cm3) / (4 * Math.PI));

/**
 * Volume in cm³ of the drop that falls from a tip of this radius in metres, by Tate's law: surface tension holds its weight.
 * About a third stays behind on the tip (Harkins and Brown).
 */
export const dropVolume = (tip: number) => ((0.65 * 2e6 * Math.PI * TENSION) / GRAVITY) * tip;
