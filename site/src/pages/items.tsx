import { useState } from "react";
import { Footer } from "@/components/footer.tsx";
import { SearchIcon } from "@/components/icons.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { Shelf, ShelfItem } from "@/components/shelf-item.tsx";
import { ITEMS } from "@/content/items.ts";

/** Every item on one page, with a field to find one. */
export function Items() {
  const [asked, setAsked] = useState(""), words = asked.toLowerCase().trim().split(/\s+/);
  const found = ITEMS.filter(({ name, title, short, line }) => words.every((word) => `${name} ${title} ${short} ${line}`.toLowerCase().includes(word)));
  return (
    <>
      <Nav />
      <main id="page" className="page min-h-svh pt-24 pb-24 lg:pt-32">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h1 className="text-title font-semibold">What is on the shelf</h1>
            <p className="mt-4 text-lead text-soft">Most come in several sizes. A beaker goes from 50 to 1000&nbsp;mL.</p>
            <NoGlass className="mt-2" />
          </div>
          <label className="flex h-12 w-full items-center gap-3 rounded-m border border-line bg-raised px-4 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-ink md:w-80">
            <SearchIcon className="text-soft" />
            <span className="sr-only">Find an item</span>
            <input type="search" value={asked} onChange={(event) => setAsked(event.target.value)} placeholder="Find an item" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-soft" />
          </label>
        </div>
        <p role="status" className={found.length ? "sr-only" : "pt-20 text-lead text-soft"}>{found.length ? `${found.length} of ${ITEMS.length} items` : "Nothing by that name. Try beaker or burette."}</p>
        <div className="pt-12"><Shelf gap={false}>{found.map((item) => <ShelfItem key={item.slug} item={item} />)}</Shelf></div>
      </main>
      <Footer />
    </>
  );
}
