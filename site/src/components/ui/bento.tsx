import type { ReactNode } from "react";
import { cn } from "@/lib/cn.ts";

/** A grid of cells of different sizes. */
export const Bento = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("grid gap-4 md:grid-cols-2", className)}>{children}</div>
);

interface CellProps {
  title: string;
  line: string;
  /** The live part. It fills a window onto the page's canvas. */
  stage: ReactNode;
  /** Numbers and controls. */
  children?: ReactNode;
  className?: string;
}

/** One thing to try, with what it shows below it. */
export const Cell = ({ title, line, stage, children, className }: CellProps) => (
  <article className={cn("flex flex-col overflow-hidden rounded-l border border-line p-2", className)}>
    <div className="window relative min-h-64 flex-1">{stage}</div>
    <div className="relative grid gap-4 px-4 pt-5 pb-4 md:px-5">
      <div>
        <h3 className="text-heading font-semibold">{title}</h3>
        <p className="mt-1 text-soft">{line}</p>
      </div>
      {children}
    </div>
  </article>
);
