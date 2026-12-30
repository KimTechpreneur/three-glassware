import { useState, type ReactNode } from "react";
import { EXTRAS, tallOf, type Extra, type ExtraName } from "@/content/extras.ts";
import { itemOf, specimen, type Item } from "@/content/items.ts";
import { isWide, SIZES, type ItemName } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import { cn } from "@/lib/utils.ts";
import type { Act } from "@/stage/act.ts";
import { CopyLabel } from "./ui/copy-label.tsx";
import { View } from "./view.tsx";

/** Items side by side on long shelves. With `gap` the burette of the page runs between the second and the third. */
export const Shelf = ({ children, gap = true }: { children: ReactNode; gap?: boolean }) => (
  <ul
    className={cn("grid gap-y-14 md:grid-cols-2 lg:gap-y-20", gap
      ? "past lg:grid-cols-[1fr_1fr_12.5rem_1fr_1fr] lg:[&>:nth-child(4n+3)]:col-start-4 side:grid-cols-[1fr_12.5rem_1fr] side:[&>:nth-child(odd)]:col-start-1 side:[&>:nth-child(even)]:col-start-3"
      : "lg:grid-cols-4 side:grid-cols-2")}
  >
    {children}
  </ul>
);

interface PlaceProps<A extends Act> {
  piece: Item | Extra;
  act: () => Promise<A>;
  onAct: (act: A) => void;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  /** Its size. */
  aside?: string;
  /** Runs when somebody starts and stops looking at it. */
  onLook: (looking: boolean) => void;
}

/** One place on a shelf: the piece, its name and the code that makes it. */
function Place<A extends Act>({ piece: { slug, name, title, line }, act, onAct, label, aside, onLook }: PlaceProps<A>) {
  const code = `new ${name}()`, { copied, copy } = useCopy(code), start = () => onLook(true), stop = () => onLook(false);
  return (
    <li className="group/item flex min-w-0 flex-col" onPointerEnter={start} onPointerLeave={stop} onFocus={start} onBlur={stop}>
      <View act={act} onAct={onAct} still={slug} label={label} turns className="h-64 md:h-72" />
      <div className="flex flex-1 flex-col border-t border-ink pt-4 pr-6">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-heading font-semibold"><a href={to(`items/${slug}/`)} className="hover:underline hover:underline-offset-4">{title}</a></h3>
          <p className="shrink-0 text-small text-soft">{aside}</p>
        </div>
        <p className="mt-1 text-soft">{line}</p>
        <p className="mt-auto flex flex-wrap items-center justify-between gap-x-4 pt-1">
          <code className="text-code whitespace-nowrap">{code}</code>
          <button type="button" onClick={copy} aria-label={`Copy ${code}`} className="-mr-2 rounded-s px-2 py-2.5 text-small font-medium text-soft hover:text-ink"><CopyLabel copied={copied} /></button>
        </p>
      </div>
    </li>
  );
}

/** An item on a shelf, half full. It fills to its top mark when somebody looks at it. */
export function ShelfItem({ item }: { item: Item }) {
  const { title, name } = item, [act, setAct] = useState<Awaited<ReturnType<typeof specimen>>>();
  useLiquidColour(act);
  return (
    <Place
      piece={item} act={() => specimen(item)} onAct={setAct} label={`${title}, half full.`}
      aside={`${SIZES[name][0]}\u00a0${isWide(name) ? "mm" : "mL"}`} onLook={(looking) => act?.fill(looking ? 1 : 0.5)}
    />
  );
}

/** A piece of equipment or an effect on a shelf. It moves while somebody looks at it, so there is never more than one at a time. */
export function ShelfExtra({ extra }: { extra: Extra }) {
  const { name, label, dials } = extra, [act, setAct] = useState<{ colour: string; playing: boolean }>();
  useLiquidColour(act);
  return (
    <Place
      piece={extra} label={label} aside={tallOf(name)} onAct={setAct} onLook={(looking) => { if (act) act.playing = looking; }}
      act={async () => new (await import("@/stage/acts/extras.ts")).Showing(name, Object.fromEntries(dials.map((dial) => [dial.label, dial.start])))}
    />
  );
}

/** Any piece of the kit by its name. */
export const ShelfPiece = ({ name }: { name: ItemName | ExtraName }) => {
  const extra = EXTRAS.find((one) => one.name === name);
  return extra ? <ShelfExtra extra={extra} /> : <ShelfItem item={itemOf(name as ItemName)} />;
};
