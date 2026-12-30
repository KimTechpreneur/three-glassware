import type { ReactNode } from "react";

/** A key to press. */
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="font-mono text-[0.8125rem] leading-none text-soft">{children}</kbd>;
