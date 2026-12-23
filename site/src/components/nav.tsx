import { lazy, Suspense, useEffect, useState, type Ref } from "react";
import { DOCS, REPO, to } from "@/lib/base.ts";
import type { Theme } from "@/lib/look.ts";
import { MenuIcon, SearchIcon } from "./icons.tsx";
import { ThemeSwitch } from "./theme-switch.tsx";
import { Button } from "./ui/button.tsx";
import { Kbd } from "./ui/kbd.tsx";
import { Sheet } from "./ui/sheet.tsx";

const CommandMenu = lazy(() => import("./command-menu.tsx"));

const LINKS = [["Items", to("items/")], ["Scenes", to("#scenes")], ["Guides", DOCS]];
const link = "rounded-s px-2 py-2.5 font-medium text-soft hover:text-ink";

const Bar = ({ onSearch }: { onSearch?: () => void }) => (
  <div className="page flex h-14 items-center text-small md:h-16">
    <a href={to()} className="-ml-2 rounded-s px-2 py-2.5 font-semibold text-ink">three-glassware</a>
    <nav aria-label="Main" className="ml-5 hidden gap-2 md:flex">
      {LINKS.map(([name, href]) => <a key={name} href={href} className={link}>{name}</a>)}
    </nav>
    <div className="ml-auto flex items-center gap-1 md:gap-2">
      <button
        type="button" onClick={onSearch} aria-keyshortcuts="Control+K"
        className="mr-1 hidden h-9 items-center gap-2 rounded-m border border-line bg-raised pr-2.5 pl-3 text-soft hover:text-ink md:flex"
      >
        <SearchIcon /> <span className="pr-6">Search</span> <Kbd>Ctrl K</Kbd>
      </button>
      <Button kind="bare" size="icon" aria-label="Search" className="md:hidden" onClick={onSearch}><SearchIcon /></Button>
      <ThemeSwitch />
      <a href={REPO} className={`${link} -mr-2 hidden md:block`}>GitHub</a>
      <Sheet title="Menu" trigger={<Button kind="bare" size="icon" aria-label="Menu" className="-mr-3 md:hidden"><MenuIcon /></Button>}>
        <nav aria-label="Main" className="mt-4 grid text-lead">
          {[...LINKS, ["GitHub", REPO]].map(([name, href]) => <a key={name} href={href} className="border-b border-line py-4 font-medium">{name}</a>)}
        </nav>
      </Sheet>
    </div>
  </div>
);

/** The bar at the top of every page. `gap` leaves it open in the middle on wide screens, for the burette. */
export function Nav({ gap }: { gap?: boolean }) {
  const [asked, setAsked] = useState(false), [open, setOpen] = useState(false);
  const search = () => {
    setAsked(true);
    setOpen(true);
  };

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      search();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);

  return (
    <header data-open={gap} className="nav fixed inset-x-0 top-0 z-40">
      <a href="#page" className="absolute top-2 left-2 z-10 -translate-y-20 rounded-m bg-ink px-4 py-3 font-semibold text-page focus:translate-y-0">Skip to the page</a>
      <Bar onSearch={search} />
      {asked && <Suspense><CommandMenu open={open} onOpenChange={setOpen} /></Suspense>}
    </header>
  );
}

/** The bar once more in the colours of a theme, to lay over the real one. It is a picture: presses go through it. */
export const NavPicture = ({ theme, ref }: { theme: Theme; ref: Ref<HTMLDivElement> }) => (
  <div ref={ref} inert aria-hidden data-theme={theme} data-open className="nav [--bar:none] pointer-events-none fixed inset-x-0 top-0 z-40 text-ink [clip-path:inset(100%)]"><Bar /></div>
);
