import { useEffect, useRef, useState, type ReactNode } from "react";
import { EXTRAS, tallOf, type Extra, type ExtraName } from "@/content/extras.ts";
import { atRest, itemOf, specimen, type Item } from "@/content/items.ts";
import { isWide, SIZES, type ItemName } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import type { Act } from "@/stage/act.ts";
import { CopyLabel } from "./ui/copy-label.tsx";
import { View } from "./view.tsx";

/** Items side by side on long shelves. */
export const Shelf = ({ children }: { children: ReactNode }) => <ul className="grid gap-y-14 md:grid-cols-2 lg:grid-cols-4 lg:gap-y-20 side:grid-cols-2">{children}</ul>;

interface PlaceProps<A extends Act> {
  piece: Item | Extra;
  act: () => Promise<A>;
  onAct: (act: A) => void;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  /** Its size. */
  aside?: string;
  /** Whether somebody looks at it now. */
  looking: boolean;
  onLook: (looking: boolean) => void;
}

/** A finger cannot point, so on a touch screen a piece counts as looked at when it has been in view for this long, in milliseconds. */
const STAY = 700;

/** One place on a shelf: the piece, its name and the code that makes it. It is a picture until somebody looks at it, so a long shelf costs nothing. */
function Place<A extends Act>({ piece: { slug, name, title, line }, act, onAct, label, aside, looking, onLook }: PlaceProps<A>) {
  const code = `new ${name}()`, { copied, copy } = useCopy(code), start = () => onLook(true), stop = () => onLook(false);
  const place = useRef<HTMLLIElement>(null), [seen, setSeen] = useState(false);
  useEffect(() => { if (looking) setSeen(true); }, [looking]);
  useEffect(() => {
    if (seen || matchMedia("(hover: hover)").matches) return;
    let timer = 0;
    const watcher = new IntersectionObserver(([{ isIntersecting }]) => {
      clearTimeout(timer);
      if (isIntersecting) timer = window.setTimeout(() => setSeen(true), STAY);
    }, { threshold: 0.6 });
    watcher.observe(place.current!);
    return () => {
      clearTimeout(timer);
      watcher.disconnect();
    };
  }, [seen]);
  return (
    <li ref={place} className="flex min-w-0 flex-col" onPointerEnter={({ pointerType }) => pointerType === "mouse" && start()} onPointerLeave={stop} onFocus={start} onBlur={stop}>
      <View act={act} onAct={onAct} still={slug} label={label} turns waits={!seen} className="h-64 md:h-72" />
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

/** An item on a shelf. It fills to its top mark when somebody looks at it. */
export function ShelfItem({ item }: { item: Item }) {
  const { title, name } = item, [act, setAct] = useState<Awaited<ReturnType<typeof specimen>>>(), [looking, setLooking] = useState(false);
  useLiquidColour(act);
  useEffect(() => act?.fill(looking ? 1 : atRest(item)), [act, looking]);
  return (
    <Place
      piece={item} act={() => specimen(item)} onAct={setAct} label={`${title}.`}
      aside={`${SIZES[name][0]}\u00a0${isWide(name) ? "mm" : "mL"}`} looking={looking} onLook={setLooking}
    />
  );
}

/** A piece of equipment or an effect on a shelf. It moves while somebody looks at it, so there is never more than one at a time. */
export function ShelfExtra({ extra }: { extra: Extra }) {
  const { name, label, dials } = extra, [act, setAct] = useState<{ colour: string; playing: boolean }>(), [looking, setLooking] = useState(false);
  useLiquidColour(act);
  useEffect(() => { if (act) act.playing = looking; }, [act, looking]);
  return (
    <Place
      piece={extra} label={label} aside={tallOf(name)} onAct={setAct} looking={looking} onLook={setLooking}
      act={async () => new (await import("@/stage/acts/extras.ts")).Showing(name, Object.fromEntries(dials.map((dial) => [dial.label, dial.start])))}
    />
  );
}

/** Any piece of the kit by its name. */
export const ShelfPiece = ({ name }: { name: ItemName | ExtraName }) => {
  const extra = EXTRAS.find((one) => one.name === name);
  return extra ? <ShelfExtra extra={extra} /> : <ShelfItem item={itemOf(name as ItemName)} />;
};
