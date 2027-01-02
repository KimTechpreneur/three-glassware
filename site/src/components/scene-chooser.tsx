import { useState, type CSSProperties } from "react";
import { SCENES, type SceneName } from "@/content/scenes.ts";
import { to } from "@/lib/base.ts";
import { ROW, useMedia } from "@/lib/use-media.ts";
import { cn } from "@/lib/utils.ts";
import { SceneCommand } from "./scene-command.tsx";
import { Scene } from "./scene.tsx";
import { Still } from "./still.tsx";
import { Tab, TabList, TabPanel, Tabs } from "./ui/tabs.tsx";

/** How each picture stands in a narrow column of the row. What goes on past the picture has to fill the column, and of the titration only the flask fits. */
const PICTURES: Partial<Record<SceneName, string>> = {
  "pouring-beaker": "wide:top-26 wide:h-80", titration: "wide:left-[calc(50%-4rem)]", "glassware-shelf": "wide:top-37 wide:h-56",
};

/** All scenes at once: side by side on wide screens, else as a list. The chosen one has the most room and is alive, and its command stands below it. */
export function SceneChooser({ className }: { className?: string }) {
  const [chosen, setChosen] = useState<string>(SCENES[0].name), row = useMedia(ROW);
  return (
    <Tabs
      value={chosen} onValueChange={setChosen} orientation={row ? "horizontal" : "vertical"}
      style={{ "--columns": SCENES.map(({ name }) => `minmax(0, ${name === chosen ? 2.4 : 1}fr)`).join(" ") } as CSSProperties}
      className={cn("card grid p-2 lg:grid-cols-[20rem_1fr] wide:grid-cols-(--columns) wide:grid-rows-[33rem] wide:gap-x-2", className)}
    >
      <TabList className="grid grid-cols-2 content-start gap-1 p-2 before:hidden lg:grid-cols-1 lg:pr-4 wide:contents">
        {SCENES.map(({ name, title, line, note }, i) => (
          <Tab
            key={name} value={name} style={{ "--at": i + 1 } as CSSProperties}
            className="group/tab flex h-auto items-center gap-3 rounded-m p-2 text-left whitespace-normal data-[state=active]:bg-line/60 lg:gap-4 wide:col-start-(--at) wide:row-span-2 wide:flex-col wide:items-stretch wide:justify-start wide:gap-0 wide:p-0 wide:data-[state=active]:row-span-1 wide:data-[state=active]:row-start-2 wide:data-[state=active]:bg-transparent"
          >
            <span className="relative size-14 shrink-0 overflow-clip rounded-s bg-page lg:h-18 lg:w-20 wide:h-132 wide:w-full wide:rounded-m wide:group-data-[state=active]/tab:hidden">
              <Still name={name} className={PICTURES[name]} />
            </span>
            <span className="wide:px-2 wide:pt-4 wide:pb-3">
              <span className="block text-body leading-tight font-semibold text-ink lg:text-heading wide:group-hover/tab:underline wide:group-hover/tab:decoration-line wide:group-hover/tab:underline-offset-4">{title}</span>
              <span className="hidden text-small text-soft lg:block wide:pt-1">{line}</span>
              {note && <span className="hidden text-small text-soft wide:group-data-[state=active]/tab:block">{note}</span>}
            </span>
          </Tab>
        ))}
      </TabList>
      {SCENES.map(({ name, title, line, tall, note }, i) => (
        <TabPanel key={name} value={name} style={{ "--at": i + 1 } as CSSProperties} className="flex min-w-0 flex-col data-[state=inactive]:hidden wide:data-[state=active]:contents">
          <Scene name={name} tall={tall} className={cn("window lg:h-132 wide:col-start-(--at) wide:row-start-1", tall ? "h-146" : "h-90")} />
          <div className="grid gap-4 px-2 pt-5 pb-3 wide:col-span-full wide:row-start-3 wide:border-t wide:border-line wide:pt-3 wide:pb-1">
            <p className="text-small text-soft lg:hidden">{line}.</p>
            {note && <p className="text-small text-soft wide:hidden">{note}</p>}
            <SceneCommand name={name} />
          </div>
          <a
            href={to(`scenes/${name}/`)} aria-label={`Open this scene: ${title}`}
            className="m-2 w-fit font-medium underline decoration-line underline-offset-4 hover:decoration-ink wide:col-start-(--at) wide:row-start-2 wide:mt-3.5 wide:self-start wide:justify-self-end"
          >
            Open this scene
          </a>
        </TabPanel>
      ))}
    </Tabs>
  );
}
