import { memo, useState } from "react";
import { fill, type Snippet, type Values } from "@/content/snippet.ts";
import { cn } from "@/lib/utils.ts";
import { useCopy } from "@/lib/use-copy.ts";
import { CopyLabel } from "./ui/copy-label.tsx";
import { Tab, TabList, TabPanel, Tabs } from "./ui/tabs.tsx";

interface Props {
  /** A name and a snippet for each tab. */
  tabs: Record<string, Snippet>;
  /** Live values for the words in the snippets. */
  values?: Values;
  className?: string;
}

/** React writes HTML again on every render, which would drop what a visitor has selected. This one waits for a change. */
const Html = memo(({ html }: { html: string }) => <div dangerouslySetInnerHTML={{ __html: html }} />);

/** Code in tabs. The numbers that a visitor changed stand out, and `Copy` takes them along. */
export function CodePanel({ tabs, values = {}, className }: Props) {
  const names = Object.keys(tabs), [open, setOpen] = useState(names[0]), { copied, copy } = useCopy(() => fill(tabs[open].text, values));
  return (
    <Tabs value={open} onValueChange={setOpen} className={cn("relative overflow-hidden rounded-l border border-line bg-raised", className)}>
      <div className="flex justify-between border-b border-line pl-4">
        <TabList>{names.map((name) => <Tab key={name} value={name}>{name}</Tab>)}</TabList>
        <button type="button" aria-label="Copy the code" onClick={copy} className="border-l border-line px-5 text-small font-semibold hover:bg-line/50 focus-visible:-outline-offset-2"><CopyLabel copied={copied} /></button>
      </div>
      {names.map((name) => (
        <TabPanel key={name} value={name} className="overflow-x-auto px-4 py-5 text-code focus-visible:-outline-offset-4">
          <Html html={fill(tabs[name].html, values, (value) => `<b class="font-medium text-liquid-text">${value}</b>`)} />
        </TabPanel>
      ))}
    </Tabs>
  );
}
