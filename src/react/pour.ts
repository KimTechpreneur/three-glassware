import { createElement, forwardRef } from "react";
import { Pour as Stream } from "../index.ts";
import { glassware, type ItemProps } from "./component.ts";
import { useVessels, type VesselSource } from "./use-vessels.ts";

export type PourProps = Omit<ItemProps<typeof Stream>, "args" | "to"> & { from: VesselSource; to: VesselSource };

const Carrier = /* @__PURE__ */ glassware(Stream);

/** Carries liquid from one vessel to another. Its ref stays null until both vessels are there. */
export const Pour = /* @__PURE__ */ forwardRef<Stream, PourProps>(function Pour({ from, to, ...props }, ref) {
  const ends = useVessels([from, to]);
  return ends && createElement(Carrier, { ...props, ref, key: `${ends[0].id} ${ends[1].id}`, args: [ends[0], ends[1]] });
});
