import { ToggleGroup } from "radix-ui";

interface Props<Value extends string> {
  choices: { value: Value; name: string; colour: string }[];
  value: Value;
  onChange: (value: Value) => void;
  /** Says what is being chosen, for screen readers. */
  label: string;
}

/** Colours to choose from. */
export function Swatches<Value extends string>({ choices, value: chosen, onChange, label }: Props<Value>) {
  return (
    <ToggleGroup.Root type="single" value={chosen} aria-label={label} onValueChange={(next) => next && onChange(next as Value)} className="-ml-2 flex">
      {choices.map(({ value, name, colour }) => (
        <ToggleGroup.Item key={value} value={value} aria-label={name} title={name} className="group grid size-11 place-items-center rounded-full">
          <span
            style={{ background: colour }}
            className="size-7 rounded-full inset-ring inset-ring-ink/25 outline-2 outline-offset-3 outline-transparent transition group-hover:scale-110 group-data-[state=on]:outline-ink"
          />
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
