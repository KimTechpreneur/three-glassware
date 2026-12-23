import { useState, type ReactNode } from "react";
import { specimen, type Item } from "@/content/items.ts";
import { to } from "@/lib/base.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { cn } from "@/lib/utils.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";
import { CopyLabel } from "./ui/copy-label.tsx";
import { View } from "./view.tsx";

/** Items side by side on long shelves. The burette of the page runs between the second and the third where there is room for four. */
export const Shelf = ({ children, className }: { children: ReactNode; className?: string }) => (
  <ul className={cn("grid gap-y-14 md:grid-cols-2 md:gap-y-16", className)}>{children}</ul>
);

/** An item on a shelf, half full. It fills to its top mark when somebody looks at it. */
export function ShelfItem({ item }: { item: Item }) {
  const { slug, title, line, name } = item, [act, setAct] = useState<Specimen>(), code = `new ${name}()`, { copied, copy } = useCopy(code);
  useLiquidColour(act);
  const fill = (share: number) => () => act?.fill(share);
  return (
    <li className="group/item flex flex-col" onPointerEnter={fill(1)} onPointerLeave={fill(0.5)} onFocus={fill(1)} onBlur={fill(0.5)}>
      <View act={() => specimen(item)} onAct={setAct} still={slug} label={`${title}, half full.`} turns className="h-64 border-b border-ink md:h-72" />
      <div className="flex flex-1 flex-col pt-4 pr-6">
        <h3 className="text-heading font-semibold"><a href={to(`items/${slug}/`)} className="hover:underline hover:underline-offset-4">{title}</a></h3>
        <p className="mt-1 text-soft">{line}</p>
        <p className="mt-auto flex items-center justify-between gap-2 pt-1">
          <code className="text-code">{code}</code>
          <button type="button" onClick={copy} aria-label={`Copy ${code}`} className="-mr-3 rounded-s px-3 py-2.5 text-small text-soft hover:text-ink"><CopyLabel copied={copied} /></button>
        </p>
      </div>
    </li>
  );
}
