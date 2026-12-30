import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils.ts";

interface Props<Choice extends string> {
  choices: Record<Choice, string>;
  value: Choice;
  onChange: (choice: Choice) => void;
  /** Says what is being chosen, for screen readers. */
  label: string;
  className?: string;
}

/** A row of choices with one chosen. */
export function Segmented<Choice extends string>({ choices, value, onChange, label, className }: Props<Choice>) {
  return (
    <ToggleGroup.Root
      type="single" value={value} aria-label={label}
      // Pressing the chosen one again would send an empty value.
      onValueChange={(next) => next && onChange(next as Choice)}
      className={cn("marked marked-pill flex w-fit max-w-full rounded-m border border-line bg-raised p-[3px]", className)}
    >
      {Object.entries<string>(choices).map(([choice, name]) => (
        <ToggleGroup.Item
          key={choice} value={choice}
          className="h-10 rounded-s px-4 text-small font-medium whitespace-nowrap text-soft hover:text-ink data-[state=on]:text-page max-md:flex-1 max-md:px-2"
        >
          {name}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
