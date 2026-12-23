import { createElement, useLayoutEffect, useRef, type ReactNode } from "react";
import type { Group, Object3D } from "three";
import { Stand, type Clamp } from "../index.ts";

interface Holder extends Object3D { hold(item: Object3D, at?: number, grip?: number): Clamp | void }

/**
 * `at` is the height of the item's origin on a `Stand`, or the place in a `TestTubeRack`.
 * `grip` is where a stand's clamp closes, in metres above the item's origin.
 */
export interface HeldProps { at?: number; grip?: number; children?: ReactNode }

/** Holds its children in the gear around it. On a `Stand` without `at`, they stand on the plate. */
export function Held({ at, grip, children }: HeldProps) {
  const spot = useRef<Group>(null);
  useLayoutEffect(() => {
    const item = spot.current!, gear = item.parent as Holder;
    if (gear instanceof Stand && at === undefined) {
      item.position.y = gear.top;
      return;
    }
    const clamp = gear.hold(item, at, grip);
    return () => {
      // Back where React put it, so that it can be taken away from there.
      gear.add(item);
      clamp?.removeFromParent();
      clamp?.dispose();
    };
  }, [at, grip]);
  return createElement("group", { ref: spot }, children);
}
