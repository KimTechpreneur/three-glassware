import { useState, type ReactNode } from "react";
import { specimen, type Item } from "@/content/items.ts";
import { isWide, SIZES } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { cn } from "@/lib/utils.ts";
import type { Specimen } from "@/stage/acts/specimen.ts";
import { CopyLabel } from "./ui/copy-label.tsx";
import { View } from "./view.tsx";

/** Items side by side on long shelves. With `gap` the burette of the page runs between the second and the third. */
export const Shelf = ({ children, gap = true }: { children: ReactNode; gap?: boolean }) => (
  <ul className={cn("grid gap-y-14 md:grid-cols-2 lg:gap-y-20", gap ? "past lg:grid-cols-[1fr_1fr_12.5rem_1fr_1fr] lg:[&>:nth-child(4n+3)]:col-start-4" : "lg:grid-cols-4")}>{children}</ul>
);

/** An item on a shelf, half full. It fills to its top mark when somebody looks at it. */
export function ShelfItem({ item }: { item: Item }) {
  const { slug, title, line, name } = item, [act, setAct] = useState<Specimen>(), code = `new ${name}()`, { copied, copy } = useCopy(code), size = SIZES[name][0];
  useLiquidColour(act);
  const fill = (share: number) => () => act?.fill(share);
  return (
    <li className="group/item flex min-w-0 flex-col" onPointerEnter={fill(1)} onPointerLeave={fill(0.5)} onFocus={fill(1)} onBlur={fill(0.5)}>
      <View act={() => specimen(item)} onAct={setAct} still={slug} label={`${title}, half full.`} turns className="h-64 md:h-72" />
      <div className="flex flex-1 flex-col border-t border-ink pt-4 pr-6">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-heading font-semibold"><a href={to(`items/${slug}/`)} className="hover:underline hover:underline-offset-4">{title}</a></h3>
          <p className="shrink-0 text-small text-soft">{size}&nbsp;{isWide(name) ? "mm" : "mL"}</p>
        </div>
        <p className="mt-1 text-soft">{line}</p>
        <p className="mt-auto flex items-center justify-between gap-4 pt-1">
          <code className="text-code whitespace-nowrap">{code}</code>
          <button type="button" onClick={copy} aria-label={`Copy ${code}`} className="-mr-2 rounded-s px-2 py-2.5 text-small font-medium text-soft hover:text-ink"><CopyLabel copied={copied} /></button>
        </p>
      </div>
    </li>
  );
}
