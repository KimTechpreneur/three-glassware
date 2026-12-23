import { extend, useFrame, type ThreeElements } from "@react-three/fiber";
import {
  createElement, forwardRef, useCallback, useEffect, useRef, type ForwardRefExoticComponent, type PropsWithoutRef, type Ref,
  type RefAttributes, type RefObject,
} from "react";
import type { Color, ColorRepresentation, EventDispatcher, Group, Object3D } from "three";
import type { Pour, Vessel } from "../index.ts";

type ItemClass = new (...args: never[]) => Object3D;
type Same<A, B, Yes, No> = (<G>() => G extends A ? 1 : 2) extends <G>() => G extends B ? 1 : 2 ? Yes : No;

/** What an item adds to a group and lets you write: no methods, nothing read only. */
type Controls<T> = {
  [K in Exclude<keyof T, keyof Group>]-?: T[K] extends Function ? never : Same<Pick<T, K>, Readonly<Pick<T, K>>, never, K>;
}[Exclude<keyof T, keyof Group>];

type Settings<T> =
  & Partial<Pick<T, Exclude<Controls<T>, "color" | "marks">>>
  & { [K in "color" | "marks" as T extends { [name in K]: Color } ? K : never]?: ColorRepresentation }
  // `defaultVolume` fills the vessel once, when it first appears.
  & (T extends Vessel ? { defaultVolume?: number; onEmpty?: () => void } : unknown)
  & (T extends Pour ? { onDrop?: (event: { volume: number }) => void } : unknown);

type Args<P extends unknown[]> = [] extends P ? { args?: P } : { args: P };

/** Props of a component: those of a `<group>`, the item's own controls and its constructor arguments. */
export type ItemProps<C extends ItemClass> =
  & Omit<ThreeElements["group"], "args" | "ref" | keyof Settings<InstanceType<C>>>
  & Settings<InstanceType<C>>
  & Args<ConstructorParameters<C>>;

export type ItemComponent<C extends ItemClass> =
  ForwardRefExoticComponent<PropsWithoutRef<ItemProps<C>> & RefAttributes<InstanceType<C>>>;

interface Item extends Object3D { volume?: number; update?(seconds: number): void }
interface Handlers { defaultVolume?: number; onEmpty?: () => void; onDrop?: (event: never) => void }

/** Vessels that have had their `defaultVolume`, so that effects that run again do not refill them. */
const filled = new WeakSet<Item>();
let made = 0;

function useListener(target: RefObject<Item | null>, type: string, listener?: (event: never) => void) {
  useEffect(() => {
    const item = target.current as EventDispatcher<Record<string, never>> | null;
    if (!item || !listener) return;
    item.addEventListener(type, listener);
    return () => item.removeEventListener(type, listener);
  });
}

/**
 * Turns a class into a component. React Three Fiber makes and disposes the object, and `update` runs every frame.
 * Props are written when their value changes, so pouring is free to change the liquid in between.
 */
export function glassware<C extends ItemClass>(Class: C): ItemComponent<C> {
  const name = `Glassware${++made}`;
  extend({ [name]: Class });
  const component = forwardRef(function Glassware({ defaultVolume, onEmpty, onDrop, ...props }: Handlers, ref: Ref<Item>) {
    const own = useRef<Item | null>(null);
    const hold = useCallback((item: Item | null) => {
      own.current = item;
      if (item && !filled.has(item)) {
        filled.add(item);
        if (defaultVolume !== undefined) item.volume = defaultVolume;
      }
      if (typeof ref === "function") ref(item);
      else if (ref) (ref as { current: Item | null }).current = item;
    }, [ref, defaultVolume]);
    useFrame((_, seconds) => own.current?.update?.(seconds));
    useListener(own, "empty", onEmpty);
    useListener(own, "drop", onDrop);
    return createElement(name.toLowerCase(), { ...props, ref: hold });
  });
  component.displayName = Class.name;
  return component as unknown as ItemComponent<C>;
}
