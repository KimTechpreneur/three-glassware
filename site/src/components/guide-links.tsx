import type { GUIDES } from "@/content/guides.ts";

/** Links to guides, side by side. */
export const GuideLinks = ({ guides }: { guides: (typeof GUIDES)[keyof typeof GUIDES][] }) => (
  <p className="flex flex-wrap gap-x-8 gap-y-2 text-small">
    {guides.map(({ title, href }) => <a key={title} href={href} className="py-1 font-medium underline decoration-line underline-offset-4 hover:decoration-ink">{title}</a>)}
  </p>
);
