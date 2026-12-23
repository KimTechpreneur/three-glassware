import {
  createElement, forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type ForwardRefExoticComponent, type PropsWithoutRef,
  type RefAttributes,
} from "react";
import { Color, type ColorRepresentation, type Object3D } from "three";
import { Flame as Fire, Plume as Dye } from "../index.ts";
import { glassware, type ItemProps } from "./component.ts";
import { useVessels, type Source, type VesselSource } from "./use-vessels.ts";

type VesselItem = new (vessel: never, seed?: number) => Object3D;

/** `vessel` is what the class asks for first. For `Shade` that can also be a piece of equipment. */
export type OnVesselProps<C extends VesselItem> = Omit<ItemProps<C>, "args"> & { vessel: Source<ConstructorParameters<C>[0]>; seed?: number };

/** A component for something that is made for one vessel. It appears once the vessel is there. */
export function onVessel<C extends VesselItem>(Class: C) {
  const Carrier = glassware(Class) as ForwardRefExoticComponent<Record<string, unknown>>;
  return forwardRef(function OnVessel({ vessel, seed, ...props }: { vessel: Source<Object3D>; seed?: number }, ref) {
    const found = useVessels([vessel]);
    return found && createElement(Carrier, { ...props, ref, key: found[0].id, args: [found[0], seed] });
  }) as unknown as ForwardRefExoticComponent<PropsWithoutRef<OnVesselProps<C>> & RefAttributes<InstanceType<C>>>;
}

/** `from` gives the colour of the vessel that is poured from. Without it, pass a `color`. */
export type PlumeProps = Omit<ItemProps<typeof Dye>, "args" | "color"> & { vessel: VesselSource; seed?: number } & (
  { from: VesselSource; color?: never } | { from?: never; color: ColorRepresentation });

const Cloud = /* @__PURE__ */ glassware(Dye);

/** Colour that sinks into a vessel where liquid lands. */
export const Plume = /* @__PURE__ */ forwardRef<Dye, PlumeProps>(function Plume({ vessel, from, seed, ...props }, ref) {
  const found = useVessels(from ? [vessel, from] : [vessel]);
  const [own] = useState(() => new Color());
  return found && createElement(Cloud, {
    ...props, ref, key: found.map(({ id }) => id).join(" "), args: [found[0], found[1]?.color ?? own, seed],
  });
});

/** `roof` is the vessel that the flame heats, or a height in metres above the barrel. */
export type FlameProps = Omit<ItemProps<typeof Fire>, "roof"> & { roof?: VesselSource | number };

const Burning = /* @__PURE__ */ glassware(Fire);

export const Flame = /* @__PURE__ */ forwardRef<Fire, FlameProps>(function Flame({ roof = Infinity, ...props }, ref) {
  const flame = useRef<Fire>(null);
  const [vessel] = useVessels(typeof roof === "number" ? [] : [roof]) ?? [];
  useImperativeHandle(ref, () => flame.current!, [props.args?.[0], props.args?.[1]]);
  // Not a prop: React Three Fiber would copy a new vessel into the old one.
  useLayoutEffect(() => {
    const over = typeof roof === "number" ? roof : vessel ?? Infinity;
    if (flame.current!.roof !== over) flame.current!.roof = over;
  });
  return createElement(Burning, { ...props, ref: flame });
});
