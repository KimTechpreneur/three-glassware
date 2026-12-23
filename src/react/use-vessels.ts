import { useFrame } from "@react-three/fiber";
import { useState, type RefObject } from "react";
import type { Vessel } from "../index.ts";

/** A vessel, or a ref to one that may not be there yet. */
export type VesselSource = Vessel | RefObject<Vessel | null>;

const read = (source: VesselSource) => ("current" in source ? source.current : source);

/** The vessels behind the sources, or null until all of them are there. */
export function useVessels(sources: VesselSource[]) {
  const [found, setFound] = useState<Vessel[] | null>(null);
  // Refs fill in after rendering, and can change without this component hearing of it.
  useFrame(() => {
    const all = sources.map(read);
    const next = all.every((vessel) => vessel !== null) ? all : null;
    if (next?.length !== found?.length || next?.some((vessel, i) => vessel !== found![i])) setFound(next);
  });
  return found;
}
