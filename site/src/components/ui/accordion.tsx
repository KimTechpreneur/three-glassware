import type { ReactNode } from "react";
import { PlusIcon } from "../icons.tsx";

/** One question that opens. It is a plain `details`, so it also works before the scripts arrive, and search in the page finds what is inside. */
export const Answer = ({ question, open, children }: { question: string; open?: boolean; children: ReactNode }) => (
  <details open={open} className="group border-b border-line first:border-t">
    <summary className="flex min-h-14 list-none items-center justify-between gap-6 py-3.5 text-heading font-semibold [&::-webkit-details-marker]:hidden">
      {question}
      <PlusIcon className="shrink-0 text-soft transition-transform duration-240 group-open:rotate-45" />
    </summary>
    <div className="max-w-[60ch] pb-6 text-soft">{children}</div>
  </details>
);
