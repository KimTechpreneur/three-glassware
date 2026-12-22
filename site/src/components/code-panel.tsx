import { useState } from "react";
import { cn } from "@/lib/cn.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { CopyLabel } from "./ui/copy-label.tsx";
import { Tab, TabList, TabPanel, Tabs } from "./ui/tabs.tsx";

interface Props {
  /** A name and a snippet for each tab. */
  tabs: Record<string, { text: string; html: string }>;
  /** Live values by the word that stands for them in the snippets, such as `VOLUME`. */
  values?: Record<string, string>;
  className?: string;
}

/** Code in tabs. The numbers that a visitor changed stand out, and `Copy` takes them along. */
export function CodePanel({ tabs, values = {}, className }: Props) {
  const names = Object.keys(tabs), [open, setOpen] = useState(names[0]);
  const fill = (code: string, write: (value: string) => string) => Object.entries(values).reduce((text, [word, value]) => text.replaceAll(word, write(value)), code);
  const { copied, copy } = useCopy(fill(tabs[open].text, (value) => value));
  return (
    <Tabs value={open} onValueChange={setOpen} className={cn("overflow-hidden rounded-l border border-line bg-raised", className)}>
      <div className="flex justify-between border-b border-line pl-5">
        <TabList>{names.map((name) => <Tab key={name} value={name}>{name}</Tab>)}</TabList>
        <button type="button" aria-label="Copy the code" onClick={copy} className="border-l border-line px-5 text-small font-semibold hover:bg-line/50 focus-visible:-outline-offset-2"><CopyLabel copied={copied} /></button>
      </div>
      {names.map((name) => (
        <TabPanel key={name} value={name} className="overflow-x-auto p-5 text-code focus-visible:-outline-offset-4">
          <div dangerouslySetInnerHTML={{ __html: fill(tabs[name].html, (value) => `<b class="font-medium text-liquid-text">${value}</b>`) }} />
        </TabPanel>
      ))}
    </Tabs>
  );
}
