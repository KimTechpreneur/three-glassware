import { Slider } from "radix-ui";
import { useRef, type ComponentProps, type PointerEvent } from "react";
import { cn } from "@/lib/utils.ts";

/**
 * The root of every slider. A finger that goes up or down over it scrolls the page and leaves the value alone.
 * Radix takes a new value as soon as a finger lands, so it hears of the finger only once that goes sideways or taps.
 */
export function SliderRoot({ className, ...props }: ComponentProps<typeof Slider.Root>) {
  const landed = useRef<globalThis.PointerEvent>(null);
  const start = () => {
    const first = landed.current!;
    landed.current = null;
    first.target!.dispatchEvent(new PointerEvent("pointerdown", first));
  };
  const land = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !event.isTrusted) return;
    landed.current = event.nativeEvent;
    event.preventDefault();
  };
  const move = (event: PointerEvent) => {
    if (!landed.current) return;
    const { clientX, clientY } = landed.current;
    if (Math.abs(event.clientX - clientX) > Math.abs(event.clientY - clientY)) start();
    else event.preventDefault();
  };
  return (
    <Slider.Root
      {...props} className={cn("relative select-none", className)} style={{ touchAction: "pan-y" }}
      onPointerDown={land} onPointerMove={move} onPointerUp={() => landed.current && start()} onPointerCancel={() => { landed.current = null; }}
    />
  );
}
