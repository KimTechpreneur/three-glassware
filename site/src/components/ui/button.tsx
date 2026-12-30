import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils.ts";

const look = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-m font-semibold whitespace-nowrap transition select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.125em]",
  {
    variants: {
      kind: {
        solid: "bg-ink text-page hover:bg-ink/85",
        line: "border border-line bg-raised text-ink hover:border-soft/60",
        bare: "text-soft hover:text-ink",
      },
      size: { m: "h-12 px-5 text-body", s: "h-11 px-4 text-small", icon: "size-11" },
    },
    defaultVariants: { kind: "solid", size: "m" },
  },
);

interface Props extends ComponentProps<"button">, VariantProps<typeof look> {
  /** Gives the look to the child, for links that look like buttons. */
  asChild?: boolean;
}

export function Button({ className, kind, size, asChild, ...props }: Props) {
  const Tag = asChild ? Slot.Root : "button";
  return <Tag type={asChild ? undefined : "button"} className={cn(look({ kind, size }), className)} {...props} />;
}
