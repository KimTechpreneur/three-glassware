import { Command } from "cmdk";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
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

const Entry = ({ onSelect, children, aside }: { onSelect: () => void; children: ReactNode; aside?: string }) => (
  <Command.Item onSelect={onSelect} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-m px-3 text-body data-[selected=true]:bg-line/60">
    {children}
    {aside && <span className="ml-auto text-small text-soft">{aside}</span>}
  </Command.Item>
);

const group = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-small [&_[cmdk-group-heading]]:text-soft";

/** Search for items, scenes, guides and actions. */
export default function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const theme = useTheme(), other = theme === "dark" ? "light" : "dark";
  const act = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };
  const go = (address: string) => act(() => location.assign(address));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-page/80 data-[state=closed]:animate-leave data-[state=open]:animate-enter" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-50 w-[min(38rem,calc(100vw-2.5rem))] -translate-x-1/2 overflow-hidden rounded-l border border-line bg-raised data-[state=closed]:animate-leave data-[state=open]:animate-enter"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Command label="Search" loop>
            <div className="flex items-center border-b border-line pr-4">
              <Command.Input placeholder="Search items, scenes and guides" className="h-14 min-w-0 flex-1 bg-transparent px-5 text-lead outline-none placeholder:text-soft" />
              <Kbd>Esc</Kbd>
            </div>
            <Command.List className="max-h-[min(26rem,60vh)] overflow-y-auto overscroll-contain p-2">
              <Command.Empty className="px-3 py-10 text-center text-soft">Nothing by that name. Try beaker, titration or phones.</Command.Empty>
              <Command.Group heading="Items" className={group}>
                {ITEMS.map(({ slug, name, title }) => <Entry key={slug} aside={range(name)} onSelect={go(to(`items/${slug}/`))}>{title}</Entry>)}
              </Command.Group>
              {Object.entries({ Equipment: EQUIPMENT, Effects: EFFECTS }).map(([heading, extras]) => (
                <Command.Group key={heading} heading={heading} className={group}>
                  {extras.map(({ slug, name, title }) => <Entry key={slug} aside={tallOf(name)} onSelect={go(to(`items/${slug}/`))}>{title}</Entry>)}
                </Command.Group>
              ))}
              <Command.Group heading="Scenes" className={group}>
                {SCENES.map(({ name, title }) => <Entry key={name} aside="React" onSelect={go(to(`scenes/${name}/`))}>{title}</Entry>)}
              </Command.Group>
              <Command.Group heading="Guides" className={group}>
                {Object.values(GUIDES).map(({ title, href }) => <Entry key={title} onSelect={go(href)}>{title}</Entry>)}
                <Entry onSelect={go(REPO)}>Code on GitHub</Entry>
              </Command.Group>
              <Command.Group heading="Do" className={group}>
                <Entry onSelect={act(() => navigator.clipboard.writeText(INSTALL))}>Copy the install command</Entry>
                <Entry onSelect={act(() => sweep(other))}>Switch to {other === "dark" ? "dark" : "bright"} field</Entry>
                {(Object.keys(LIQUIDS) as Liquid[]).map((liquid) => (
                  <Entry key={liquid} onSelect={act(() => setLook({ liquid }))}>
                    Change the liquid to {LIQUIDS[liquid].name.toLowerCase()}
                    <span className="ml-auto size-4 rounded-full inset-ring inset-ring-ink/20" style={{ background: LIQUIDS[liquid][theme] }} />
                  </Entry>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
