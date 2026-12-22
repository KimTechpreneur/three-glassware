import { useState, type ReactNode } from "react";
import { addScene, RUNNERS, type Runner } from "@/content/commands.ts";
import { SCENES } from "@/content/scenes.ts";
import { cn } from "@/lib/cn.ts";
import { CommandLine } from "./ui/command-line.tsx";
import { Segmented } from "./ui/segmented.tsx";
import { Tab, TabList, TabPanel, Tabs } from "./ui/tabs.tsx";

const runners = Object.fromEntries(Object.keys(RUNNERS).map((name) => [name, name])) as Record<Runner, string>;

/** A list of scenes with one alive beside it, and the command that adds it to a project. */
export function SceneChooser({ stage, className }: { stage: (name: string) => ReactNode; className?: string }) {
  const [runner, setRunner] = useState<Runner>("npm");
  return (
    <Tabs defaultValue={SCENES[0].name} orientation="vertical" className={cn("grid overflow-hidden rounded-l border border-line p-2 lg:grid-cols-[20rem_1fr]", className)}>
      <TabList className="relative flex-col gap-1 bg-raised p-2 before:hidden lg:pr-4">
        {SCENES.map(({ name, title, line }) => (
          <Tab key={name} value={name} className="h-auto rounded-m px-4 py-3 text-left data-[state=active]:bg-line/60">
            <span className="block text-heading font-semibold text-ink">{title}</span>
            <span className="block text-small text-soft">{line}</span>
          </Tab>
        ))}
      </TabList>
      {SCENES.map(({ name }) => (
        <TabPanel key={name} value={name} className="flex min-w-0 flex-col data-[state=inactive]:hidden">
          <div className="window relative h-90 lg:h-120">{stage(name)}</div>
          <div className="relative flex flex-wrap items-start gap-3 px-2 pt-5 pb-3">
            <Segmented label="Package manager" choices={runners} value={runner} onChange={setRunner} />
            <CommandLine command={addScene(name, runner)} label="Copy the command" className="min-w-0 flex-1 basis-80" />
          </div>
        </TabPanel>
      ))}
    </Tabs>
  );
}
