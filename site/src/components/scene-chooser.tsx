import { SCENES } from "@/content/scenes.ts";
import { to } from "@/lib/base.ts";
import { cn } from "@/lib/utils.ts";
import { SceneCommand } from "./scene-command.tsx";
import { Scene } from "./scene.tsx";
import { Still } from "./still.tsx";
import { Tab, TabList, TabPanel, Tabs } from "./ui/tabs.tsx";

/** A list of scenes with one alive beside it, and the command that adds it to a project. */
export const SceneChooser = ({ className }: { className?: string }) => (
  <Tabs defaultValue={SCENES[0].name} orientation="vertical" className={cn("card grid p-2 lg:grid-cols-[20rem_1fr]", className)}>
    <TabList className="grid grid-cols-2 content-start gap-1 p-2 before:hidden lg:grid-cols-1 lg:pr-4">
      {SCENES.map(({ name, title, line }) => (
        <Tab key={name} value={name} className="flex h-auto items-center gap-3 rounded-m p-2 text-left whitespace-normal data-[state=active]:bg-line/60 lg:gap-4">
          <span className="relative size-14 shrink-0 overflow-clip rounded-s bg-page lg:h-18 lg:w-20"><Still name={name} /></span>
          <span>
            <span className="block text-body leading-tight font-semibold text-ink lg:text-heading">{title}</span>
            <span className="hidden text-small text-soft lg:block">{line}</span>
          </span>
        </Tab>
      ))}
    </TabList>
    {SCENES.map(({ name, title, line, tall, note }) => (
      <TabPanel key={name} value={name} className="flex min-w-0 flex-col data-[state=inactive]:hidden">
        <Scene name={name} tall={tall} className={cn("window lg:h-132", tall ? "h-146" : "h-90")} />
        <div className="grid gap-4 px-2 pt-5 pb-3">
          <p className="text-small text-soft lg:hidden">{line}.</p>
          {note && <p className="text-small text-soft">{note}</p>}
          <SceneCommand name={name} />
          <a href={to(`scenes/${name}/`)} aria-label={`Open this scene: ${title}`} className="justify-self-start font-medium underline decoration-line underline-offset-4 hover:decoration-ink">Open this scene</a>
        </div>
      </TabPanel>
    ))}
  </Tabs>
);
