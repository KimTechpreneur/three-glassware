import { useFrame } from "@react-three/fiber";
import { useState, type RefObject } from "react";
import type { Object3D } from "three";
import type { Vessel } from "../index.ts";

/** Something in the scene, or a ref to it that may be empty still. */
export type Source<T extends Object3D> = T | RefObject<T | null>;
export type VesselSource = Source<Vessel>;

const read = <T extends Object3D>(source: Source<T>) => ("current" in source ? source.current : source);

/** The vessels behind the sources, or null until all of them are there. */
export function useVessels<T extends Object3D = Vessel>(sources: Source<T>[]) {
  const [found, setFound] = useState<T[] | null>(null);
  // Refs fill in after rendering, and can change without this component hearing of it.
  useFrame(() => {
    const all = sources.map(read<T>);
    const next = all.every((one): one is T => one !== null) ? all : null;
    if (next?.length !== found?.length || next?.some((one, i) => one !== found![i])) setFound(next);
  });
  return found;
}
