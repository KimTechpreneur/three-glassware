import { Command } from "cmdk";
import { Dialog } from "radix-ui";
import { useState, type ReactNode } from "react";
import { INSTALL } from "@/content/commands.ts";
import { GUIDES } from "@/content/guides.ts";
import { EFFECTS, EQUIPMENT, tallOf } from "@/content/extras.ts";
import { ITEMS } from "@/content/items.ts";
import { SCENES } from "@/content/scenes.ts";
import { range } from "@/content/sizes.ts";
import { LIQUIDS, type Liquid } from "@/content/liquids.ts";
import { REPO, to } from "@/lib/base.ts";
import { setLook, sweep, useTheme } from "@/lib/look.ts";
import { Kbd } from "./ui/kbd.tsx";

interface EntryProps {
  name: string;
  onSelect: () => void;
  aside?: ReactNode;
  /** Other words that people look for it with. */
  words?: string;
}

const Entry = ({ name, onSelect, aside }: EntryProps) => (
  <Command.Item value={name} onSelect={onSelect} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-m px-3 text-body data-[selected=true]:bg-line/60">
    {name}
    {aside && <span className="ml-auto text-small text-soft">{aside}</span>}
  </Command.Item>
);

/** Words that Americans spell another way, as they stand on this page. */
const british = (asked: string) => asked.replace(/\b(col|vap)or/g, "$1our");

/** How well an entry fits: a whole word or the start of a word in its name, then the same in its other words, then a hit inside a word. */
function rank({ name, words = "" }: EntryProps, asked: string) {
  const own = name.toLowerCase().split(/[^\p{L}\d]+/u), others = words.split(" ");
  const marks = british(asked.toLowerCase()).trim().split(/\s+/).map((part) => {
    if (own.includes(part)) return 6;
    // Two letters are more often a short word, such as pH, than the start of a name.
    if (part.length > 2 && own.some((word) => word.startsWith(part))) return 5;
    if (others.includes(part)) return 4;
    if (own.some((word) => word.startsWith(part))) return 3;
    if (others.some((word) => word.startsWith(part))) return 2;
    return own.some((word) => word.includes(part)) ? 1 : 0;
  });
  return Math.min(...marks);
}

/** The entries under their headings, or in a search the hits with the best first. */
function Finder({ groups }: { groups: Record<string, EntryProps[]> }) {
  const [asked, setAsked] = useState("");
  const hits = Object.values(groups).flat().map((entry) => ({ entry, mark: rank(entry, asked) })).filter(({ mark }) => mark).sort((a, b) => b.mark - a.mark);
  return (
    <Command label="Search" shouldFilter={false} loop>
      <div className="flex items-center border-b border-line pr-4">
        <Command.Input value={asked} onValueChange={setAsked} placeholder="Search items, scenes and guides" className="h-14 min-w-0 flex-1 bg-transparent px-5 text-lead outline-none placeholder:text-soft" />
        <Kbd>Esc</Kbd>
      </div>
      <Command.List className="max-h-[min(26rem,60vh)] overflow-y-auto overscroll-contain p-2">
        <Command.Empty className="px-3 py-10 text-center text-soft">Nothing by that name. Try beaker, titration or phones.</Command.Empty>
        {asked.trim() ? hits.map(({ entry }) => <Entry key={entry.name} {...entry} />) : Object.entries(groups).map(([heading, entries]) => (
          <Command.Group key={heading} heading={heading} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-small [&_[cmdk-group-heading]]:text-soft">
            {entries.map((entry) => <Entry key={entry.name} {...entry} />)}
          </Command.Group>
        ))}
      </Command.List>
    </Command>
  );
}

/** Search for items, scenes, guides and actions. */
export default function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const theme = useTheme(), other = theme === "dark" ? "light" : "dark";
  const act = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };
  const go = (address: string) => act(() => location.assign(address));
  const extras = (list: typeof EQUIPMENT) => list.map(({ slug, name, title, words }) => ({ name: title, words, aside: tallOf(name), onSelect: go(to(`items/${slug}/`)) }));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-page/80 data-[state=closed]:animate-leave data-[state=open]:animate-enter" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-50 w-[min(38rem,calc(100vw-2.5rem))] -translate-x-1/2 overflow-hidden rounded-l border border-line bg-raised data-[state=closed]:animate-leave data-[state=open]:animate-enter"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Finder groups={{
            Items: ITEMS.map(({ slug, name, title, words }) => ({ name: title, words, aside: range(name), onSelect: go(to(`items/${slug}/`)) })),
            Equipment: extras(EQUIPMENT),
            Effects: extras(EFFECTS),
            Scenes: SCENES.map(({ name, title, words }) => ({ name: title, words, aside: "React", onSelect: go(to(`scenes/${name}/`)) })),
            Guides: [
              ...Object.values(GUIDES).map(({ title, href, words }) => ({ name: title, words, onSelect: go(href) })),
              { name: "Code on GitHub", onSelect: go(REPO) },
            ],
            Do: [
              { name: "Copy the install command", onSelect: act(() => navigator.clipboard.writeText(INSTALL)) },
              { name: `Switch to ${other === "dark" ? "dark" : "bright"} field`, words: "dark light theme background", onSelect: act(() => sweep(other)) },
              ...(Object.keys(LIQUIDS) as Liquid[]).map((liquid) => ({
                name: `Change the liquid to ${LIQUIDS[liquid].name.toLowerCase()}`, words: "colour", onSelect: act(() => setLook({ liquid })),
                aside: <span className="block size-4 rounded-full inset-ring inset-ring-ink/20" style={{ background: LIQUIDS[liquid][theme] }} />,
              })),
            ],
          }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
