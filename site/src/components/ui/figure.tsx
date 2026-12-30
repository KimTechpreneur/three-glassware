import type { ReactNode } from "react";

/** A number with what it counts below it. */
export const Figure = ({ children, caption }: { children: ReactNode; caption: string }) => (
  <p className="min-w-0">
    <span className="block text-number font-medium">{children}</span>
    <span className="block text-small text-soft">{caption}</span>
  </p>
);
