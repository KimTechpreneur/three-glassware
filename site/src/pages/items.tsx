import { useState, type ReactNode } from "react";
import { Footer } from "@/components/footer.tsx";
import { SearchIcon } from "@/components/icons.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { Shelf, ShelfPiece } from "@/components/shelf-item.tsx";
import { EXTRAS, type Extra } from "@/content/extras.ts";
import { ITEMS, type Item } from "@/content/items.ts";

const GROUPS: { title: string; line: ReactNode; pieces: (Item | Extra)[] }[] = [
  { title: "Glass", line: <>Most come in several sizes. A beaker goes from 50 to 1000&nbsp;mL.</>, pieces: ITEMS },
  { title: "Equipment and effects", line: "What holds the glass, what heats it and what happens in it. Point at one to see it move.", pieces: EXTRAS },
];
const COUNT = GROUPS.flatMap(({ pieces }) => pieces).length;

/** Everything in the kit on one page, with a field to find a piece. */
export function Items() {
  const [asked, setAsked] = useState(""), words = asked.toLowerCase().trim().split(/\s+/);
  const groups = GROUPS.map((group) => ({ ...group, pieces: group.pieces.filter(({ name, title, line, words: others }) => words.every((word) => `${name} ${title} ${line} ${others} ${group.title}`.toLowerCase().includes(word))) }));
  const found = groups.flatMap(({ pieces }) => pieces).length;
  return (
    <>
      <Nav />
      <main id="page" className="page min-h-svh pt-24 pb-24 lg:pt-32">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h1 className="text-item font-semibold">What is on the shelf</h1>
            <NoGlass className="mt-2" />
          </div>
          <label className="flex h-12 w-full items-center gap-3 rounded-m border border-line bg-raised px-4 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-ink md:w-80">
            <SearchIcon />
            <span className="sr-only">Find an item</span>
            <input type="search" value={asked} onChange={(event) => setAsked(event.target.value)} placeholder="Find an item" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-soft" />
          </label>
        </div>
        <p role="status" className={found ? "sr-only" : "pt-20 text-lead text-soft"}>{found ? `${found} of ${COUNT} items` : "Nothing by that name. Try beaker or burette."}</p>
        {groups.map(({ title, line, pieces }) => pieces.length > 0 && (
          <section key={title} className="pt-14 first-of-type:pt-10 lg:pt-24 lg:first-of-type:pt-12">
            <Shelf
              head={
                <div className="-mb-8 md:col-span-2 lg:mb-0">
                  <h2 className="flex items-end pb-3 text-title font-semibold lg:h-72">{title}</h2>
                  <p className="max-w-[27.5rem] text-soft lg:max-w-none lg:border-t lg:border-ink lg:pt-4 lg:pr-6">{line}</p>
                </div>
              }
            >
              {pieces.map(({ slug, name }) => <ShelfPiece key={slug} name={name} />)}
            </Shelf>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
