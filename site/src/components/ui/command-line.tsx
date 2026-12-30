import { Fragment } from "react";
import { cn } from "@/lib/utils.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { CopyLabel } from "./copy-label.tsx";

/** A command to copy. Long ones wrap after a slash and are never cut off. */
export function CommandLine({ command, label, className }: { command: string; label: string; className?: string }) {
  const { copied, copy } = useCopy(command);
  return (
    <div className={cn("flex w-fit max-w-full items-stretch overflow-hidden rounded-m border border-line bg-raised", className)}>
      <code className="min-w-0 flex-1 px-4 py-3.5 md:px-4.5 text-code wrap-anywhere">
        {command.split("/").map((part, i) => <Fragment key={i}>{i > 0 && <>/<wbr /></>}{part}</Fragment>)}
      </code>
      <button type="button" aria-label={label} onClick={copy} className="border-l border-line px-4 md:px-4.5 text-small font-semibold hover:bg-line/50 focus-visible:-outline-offset-2">
        <CopyLabel copied={copied} />
      </button>
    </div>
  );
}
