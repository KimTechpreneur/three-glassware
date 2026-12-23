import * as kit from "../index.ts";
import { glassware } from "./component.ts";
import { onVessel } from "./effects.ts";

export { glassware, type ItemComponent, type ItemProps } from "./component.ts";
export { Flame, onVessel, Plume, type FlameProps, type OnVesselProps, type PlumeProps } from "./effects.ts";
export { Held, type HeldProps } from "./held.ts";
export { Pour, type PourProps } from "./pour.ts";
export { useVessel } from "./use-vessel.ts";
export type { VesselSource } from "./use-vessels.ts";

export const Beaker = /* @__PURE__ */ glassware(kit.Beaker);
export const Burette = /* @__PURE__ */ glassware(kit.Burette);
export const ConicalFlask = /* @__PURE__ */ glassware(kit.ConicalFlask);
export const Dropper = /* @__PURE__ */ glassware(kit.Dropper);
export const Funnel = /* @__PURE__ */ glassware(kit.Funnel);
export const MeasuringCylinder = /* @__PURE__ */ glassware(kit.MeasuringCylinder);
export const OpenVessel = /* @__PURE__ */ glassware(kit.OpenVessel);
export const PetriDish = /* @__PURE__ */ glassware(kit.PetriDish);
export const Pipette = /* @__PURE__ */ glassware(kit.Pipette);
export const ReagentBottle = /* @__PURE__ */ glassware(kit.ReagentBottle);
export const RoundBottomFlask = /* @__PURE__ */ glassware(kit.RoundBottomFlask);
export const SeparatingFunnel = /* @__PURE__ */ glassware(kit.SeparatingFunnel);
export const TestTube = /* @__PURE__ */ glassware(kit.TestTube);
export const VolumetricFlask = /* @__PURE__ */ glassware(kit.VolumetricFlask);
export const WatchGlass = /* @__PURE__ */ glassware(kit.WatchGlass);

export const BunsenBurner = /* @__PURE__ */ glassware(kit.BunsenBurner);
export const Hotplate = /* @__PURE__ */ glassware(kit.Hotplate);
export const Stand = /* @__PURE__ */ glassware(kit.Stand);
export const TestTubeRack = /* @__PURE__ */ glassware(kit.TestTubeRack);
export const Tripod = /* @__PURE__ */ glassware(kit.Tripod);

export const Bubbles = /* @__PURE__ */ onVessel(kit.Bubbles);
export const Precipitate = /* @__PURE__ */ onVessel(kit.Precipitate);
export const Shade = /* @__PURE__ */ onVessel(kit.Shade);
export const Steam = /* @__PURE__ */ onVessel(kit.Steam);
