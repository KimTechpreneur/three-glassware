import { SCENES } from "@/content/scenes.ts";
import { to } from "@/lib/base.ts";
import { cn } from "@/lib/utils.ts";
import { SceneCommand } from "./scene-command.tsx";
import { Scene } from "./scene.tsx";
import { Tab, TabList, TabPanel, Tabs } from "./ui/tabs.tsx";

/** A list of scenes with one alive beside it, and the command that adds it to a project. */
export const SceneChooser = ({ className }: { className?: string }) => (
  <Tabs defaultValue={SCENES[0].name} orientation="vertical" className={cn("card grid p-2 lg:grid-cols-[20rem_1fr]", className)}>
    <TabList className="flex-col gap-1 p-2 before:hidden lg:pr-4">
      {SCENES.map(({ name, title, line }) => (
        <Tab key={name} value={name} className="h-auto rounded-m px-4 py-3 text-left whitespace-normal data-[state=active]:bg-line/60">
          <span className="block text-heading font-semibold text-ink">{title}</span>
          <span className="hidden text-small text-soft in-data-[state=active]:block lg:block">{line}</span>
        </Tab>
      ))}
    </TabList>
    {SCENES.map(({ name, title, tall, note }) => (
      <TabPanel key={name} value={name} className="flex min-w-0 flex-col data-[state=inactive]:hidden">
        <Scene name={name} className={cn("window lg:h-132", tall ? "h-146" : "h-90")} />
        <div className="grid gap-4 px-2 pt-5 pb-3">
          {note && <p className="text-small text-soft">{note}</p>}
          <SceneCommand name={name} />
          <a href={to(`scenes/${name}/`)} aria-label={`Open this scene: ${title}`} className="justify-self-start font-medium underline decoration-line underline-offset-4 hover:decoration-ink">Open this scene</a>
        </div>
      </TabPanel>
    ))}
  </Tabs>
);
