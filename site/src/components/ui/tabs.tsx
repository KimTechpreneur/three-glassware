import { Tabs as Base } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils.ts";

export const Tabs = Base.Root;

export const TabList = ({ className, ...props }: ComponentProps<typeof Base.List>) => (
  <Base.List className={cn("marked marked-line flex min-w-0 gap-6 overflow-x-auto", className)} {...props} />
);

export const Tab = ({ className, ...props }: ComponentProps<typeof Base.Trigger>) => (
  <Base.Trigger
    // Radix does this too, but then the browser draws a ring as if the keyboard had come here.
    onMouseDown={({ currentTarget }) => currentTarget.focus({ focusVisible: false })}
    className={cn("h-12 shrink-0 text-small whitespace-nowrap font-medium text-soft hover:text-ink focus-visible:-outline-offset-2 data-[state=active]:text-ink", className)}
    {...props}
  />
);

export const TabPanel = Base.Content;
