import { useContext, useEffect, useRef, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils.ts";
import type { Act } from "@/stage/act.ts";
import { StageContext } from "@/stage/open-stage.ts";
import { Still } from "./still.tsx";

/** How far the mouse alone looks round the items, and a drag over the height of the view, in radians. */
const GLANCE = 0.22;
const DRAG = 3.2;
const KEYS: Record<string, [yaw: number, pitch: number]> = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };

interface Props<A extends Act> {
  /** Loads the act. It runs once, when the view comes near the screen. The canvas lies over the view, for acts that take the pointer. */
  act: (canvas: HTMLCanvasElement) => Promise<A>;
  /** Name of the still that shows until the act plays, and always without WebGL. */
  still: string;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  /** Lets people turn the items with a drag or the arrow keys, instead of a glance with the mouse. */
  turns?: boolean;
  /** The act has hands of its own, so people can pick up what is in it. */
  hands?: boolean;
  /** Keeps the still for now. The act is made once this ends. */
  waits?: boolean;
  className?: string;
  onAct?: (act: A) => void;
}

/** A window onto the stage. Its size and place on the page decide where the act is drawn. */
export function View<A extends Act>({ act: load, still, label, turns, hands, waits, className, onAct }: Props<A>) {
  const box = useRef<HTMLDivElement>(null), act = useRef<A>(null), stage = useContext(StageContext);

  useEffect(() => {
    if (waits) return;
    let stop: (() => void) | undefined, gone = false;
    stage?.then((open) => {
      if (!open || gone) return;
      stop = open.show(box.current!, async () => {
        act.current = await load(box.current!.querySelector("canvas")!);
        onAct?.(act.current);
        return act.current;
      });
    });
    return () => {
      gone = true;
      stop?.();
    };
    // `act` and `onAct` are written inline by every page and never change what they do.
  }, [stage, waits]);

  return (
    <div
      ref={box} data-still={still} aria-label={turns ? `${label} Turn it with the arrow keys.` : label}
      className={cn("group/view relative overflow-clip", hands && "[&_button]:outline-ink!", className)}
      {...(hands ? { role: "group" } : turns ? turning(act) : glancing(act))}
    >
      <Still name={still} className="group-data-live/view:invisible" />
      {/* Hands need it under the pointer, so there it is clear instead of hidden. */}
      <canvas
        aria-hidden
        className={cn("absolute inset-0 size-full rounded-[inherit]", hands ? "opacity-0 group-data-kept/view:opacity-100" : "invisible group-data-kept/view:visible")}
      />
    </div>
  );
}

type Holder = { readonly current: Act | null };

const glancing = (act: Holder): HTMLAttributes<HTMLElement> => ({
  role: "img",
  onPointerMove: ({ currentTarget, clientX, clientY }) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    act.current?.look((0.5 - (clientX - left) / width) * GLANCE, ((clientY - top) / height - 0.5) * GLANCE);
  },
  onPointerLeave: () => act.current?.look(0, 0),
});

function turning(act: Holder): HTMLAttributes<HTMLElement> & { "data-turns": "" } {
  const by = (yaw: number, pitch: number) => {
    const { yaw: from, pitch: tilt } = act.current?.looking ?? { yaw: 0, pitch: 0 };
    act.current?.look(from + yaw, Math.min(1.2, Math.max(-0.1, tilt + pitch)));
  };
  return {
    role: "application",
    tabIndex: 0,
    "data-turns": "",
    onPointerDown: (event: PointerEvent) => event.currentTarget.setPointerCapture(event.pointerId),
    onPointerMove: ({ buttons, movementX, movementY, currentTarget: { clientHeight } }: PointerEvent) => {
      if (buttons) by((-movementX / clientHeight) * DRAG, (movementY / clientHeight) * DRAG);
    },
    onKeyDown: (event: KeyboardEvent) => {
      const step = KEYS[event.key];
      if (!step) return;
      event.preventDefault();
      by(...step);
    },
  };
}
