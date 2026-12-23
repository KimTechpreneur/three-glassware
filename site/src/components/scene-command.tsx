import { useState } from "react";
import { addScene, RUNNERS, type Runner } from "@/content/commands.ts";
import type { SceneName } from "@/content/scenes.ts";
import { CommandLine } from "./ui/command-line.tsx";
import { Segmented } from "./ui/segmented.tsx";

const runners = Object.fromEntries(Object.keys(RUNNERS).map((name) => [name, name])) as Record<Runner, string>;

/** The command that adds a scene to a project, for each package manager. */
export function SceneCommand({ name }: { name: SceneName }) {
  const [runner, setRunner] = useState<Runner>("npm");
  return (
    <div className="flex flex-wrap items-start gap-3">
      <Segmented label="Package manager" choices={runners} value={runner} onChange={setRunner} />
      <CommandLine command={addScene(name, runner)} label="Copy the command" className="min-w-0 flex-1 basis-80" />
    </div>
  );
}
