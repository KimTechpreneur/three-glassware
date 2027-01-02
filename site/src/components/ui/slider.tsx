import { Slider as Base } from "radix-ui";
import { useId } from "react";
import { SliderRoot } from "./slider-root.tsx";

interface Props {
  label: string;
  value: number;
  min?: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format: (value: number) => string;
}

/** A slider in one line: its name, the track and the value. */
export function Slider({ label, value, min = 0, max, step, onChange, format }: Props) {
  const name = useId();
  return (
    <div className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center text-body">
      <span id={name} className="text-soft">{label}</span>
      <SliderRoot
        value={[value]} min={min} max={max} step={step} onValueChange={([next]) => onChange(next)}
        className="flex h-11 items-center"
      >
        <Base.Track className="relative h-0.5 flex-1 bg-line">
          <Base.Range className="absolute -inset-y-px bg-liquid" />
        </Base.Track>
        <Base.Thumb
          aria-labelledby={name} aria-valuetext={format(value)}
          className="relative block size-6 cursor-grab rounded-full border-[2.5px] border-ink bg-page transition-transform before:absolute before:-inset-3 hover:scale-110 active:scale-110 active:cursor-grabbing"
        />
      </SliderRoot>
      <span className="text-right font-medium">{format(value)}</span>
    </div>
  );
}
