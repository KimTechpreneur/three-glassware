import type { ReactNode } from "react";

/** The heading of a section and its first words, one on each side of the burette where there is room. */
export const Intro = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <div className="past grid gap-y-4 pb-8 lg:grid-cols-2 lg:gap-x-50 lg:pb-12">
    <h2 className="max-w-[30rem] text-title font-semibold">{title}</h2>
    <p className="max-w-[30rem] text-lead text-soft lg:pt-1.5">{children}</p>
  </div>
);
