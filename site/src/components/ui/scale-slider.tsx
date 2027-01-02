import { Slider } from "radix-ui";
import { memo } from "react";
import { cn } from "@/lib/utils.ts";
import { SliderRoot } from "./slider-root.tsx";

/** The knob is this wide, in pixels. The scale ends half of it before both edges. */
export const THUMB = 24;

interface Props {
  label: string;
  value: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Distance between two lines, and how many lines there are to each number. */
  line: number;
  linesPerNumber: number;
  /** Writes a value the way people say it, such as `39°`. */
  format: (value: number) => string;
  /** What a screen reader says for the value, when there is more to tell. */
  spoken?: string;
  /** A point on the scale worth knowing. */
  note?: { at: number; text: string };
  className?: string;
}

const placeOf = (point: number, max: number) => ({ left: `calc(${(point / max) * 100}% + ${(0.5 - point / max) * THUMB}px)` });

/** The lines and numbers. They stay as they are while the knob moves, which can be in every frame. */
const Lines = memo(({ max, line, linesPerNumber, format }: Pick<Props, "max" | "line" | "linesPerNumber" | "format">) => (
  <span aria-hidden className="absolute inset-x-0 top-9 text-small text-soft">
    {Array.from({ length: Math.floor(max / line) + 1 }, (_, i) => {
      const numbered = i % linesPerNumber === 0;
      return (
        <span key={i} style={placeOf(i * line, max)} className="absolute top-0 grid -translate-x-1/2 justify-items-center">
          <span className={cn("w-px", numbered ? "h-3.5 bg-ink" : "h-2 bg-soft")} />
          {numbered && <span className="pt-0.5">{format(Number((i * line).toFixed(2)))}</span>}
        </span>
      );
    })}
  </span>
));

/** A slider that reads like the scale on a burette. */
export function ScaleSlider({ label, value, max, step, onChange, line, linesPerNumber, format, spoken, note, className }: Props) {
  return (
    <SliderRoot
      value={[value]} max={max} step={step} onValueChange={([next]) => onChange(next)}
      className={cn("block h-20 w-full", className)}
    >
      {note && (
        <span aria-hidden style={placeOf(note.at, max)} className="absolute top-0 -translate-x-1/2 text-small whitespace-nowrap text-liquid-text after:mx-auto after:block after:h-3 after:w-0.5 after:bg-current">
          {note.text}
        </span>
      )}
      <Slider.Track className="absolute inset-x-0 top-9 h-0.5 bg-line">
        <Slider.Range className="absolute -inset-y-px bg-liquid" />
      </Slider.Track>
      <Lines max={max} line={line} linesPerNumber={linesPerNumber} format={format} />
      {/* A whole `Thumb` brings a hidden field for forms, and to look at that Chrome lays out all that stands around it. */}
      <Slider.unstable_ThumbProvider>
        <Slider.unstable_ThumbTrigger
          aria-label={label} aria-valuetext={spoken ?? format(value)}
          className="relative top-6 block size-6 cursor-grab rounded-full border-[2.5px] border-ink bg-page transition-transform before:absolute before:-inset-3 hover:scale-110 active:scale-110 active:cursor-grabbing"
        />
      </Slider.unstable_ThumbProvider>
    </SliderRoot>
  );
}
