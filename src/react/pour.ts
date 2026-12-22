import { useFrame } from "@react-three/fiber";
import { createElement, forwardRef, useState, type RefObject } from "react";
import { Pour as Stream, type Vessel } from "../index.ts";
import { glassware, type ItemProps } from "./component.ts";

/** A vessel, or a ref to one that may not be there yet. */
export type VesselSource = Vessel | RefObject<Vessel | null>;

export type PourProps = Omit<ItemProps<typeof Stream>, "args"> & { from: VesselSource; to: VesselSource };

const Carrier = /* @__PURE__ */ glassware(Stream);
const read = (source: VesselSource) => ("current" in source ? source.current : source);

/** Carries liquid from one vessel to another. Its ref stays null until both vessels are there. */
export const Pour = /* @__PURE__ */ forwardRef<Stream, PourProps>(function Pour({ from, to, ...props }, ref) {
  const [ends, setEnds] = useState<[Vessel, Vessel] | null>(null);
  // Refs fill in after rendering, and can change without this component hearing of it.
  useFrame(() => {
    const source = read(from), target = read(to);
    const next: [Vessel, Vessel] | null = source && target ? [source, target] : null;
    if (next?.[0] !== ends?.[0] || next?.[1] !== ends?.[1]) setEnds(next);
  });
  return ends && createElement(Carrier, { ...props, ref, key: `${ends[0].id} ${ends[1].id}`, args: ends });
});
