import { EXTRAS, type ExtraName } from "@/content/extras.ts";
import { ITEMS } from "@/content/items.ts";
import type { ItemName } from "@/content/sizes.ts";
import { to } from "@/lib/base.ts";
import { Shelf, ShelfPiece } from "./shelf-item.tsx";

const ALL = [...ITEMS, ...EXTRAS];

/** The end of a page about one piece: what it is used with, and the ones before and after it. */
export function PieceEnd({ slug, pairs }: { slug: string; pairs: (ItemName | ExtraName)[] }) {
  const at = ALL.findIndex((piece) => piece.slug === slug);
  return (
    <>
      <section className="border-t border-line py-section">
        <h2 className="mb-10 text-title font-semibold">Goes well with</h2>
        <Shelf gap={false}>{pairs.map((pair) => <ShelfPiece key={pair} name={pair} />)}</Shelf>
      </section>
      <nav aria-label="Items beside this one" className="flex justify-between gap-6 border-t border-line py-6 font-medium">
        {[ALL[at - 1], ALL[at + 1]].map((other, i) => (other ? <a key={other.slug} href={to(`items/${other.slug}/`)} className="py-2 text-soft last:text-right hover:text-ink">{["Previous", "Next"][i]}: {other.title}</a> : <span key={i} />))}
      </nav>
    </>
  );
}
