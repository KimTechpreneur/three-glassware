import stage from "../../../registry/glass-stage.tsx?snippet";
import boiling from "../../../registry/boiling-flask.tsx?snippet";
import shelf from "../../../registry/glassware-shelf.tsx?snippet";
import pouring from "../../../registry/pouring-beaker.tsx?snippet";
import titration from "../../../registry/titration.tsx?snippet";
import { CodePanel } from "@/components/code-panel.tsx";
import { Footer } from "@/components/footer.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { SceneCommand } from "@/components/scene-command.tsx";
import { Scene } from "@/components/scene.tsx";
import { GUIDES } from "@/content/guides.ts";
import { SCENES, type ReadyScene, type SceneName } from "@/content/scenes.ts";
import type { Snippet } from "@/content/snippet.ts";
import { to } from "@/lib/base.ts";
import { cn } from "@/lib/utils.ts";

/** What the command puts into a project. */
const FILES: Record<SceneName, Record<string, Snippet>> = {
  "pouring-beaker": { "pouring-beaker.tsx": pouring, "glass-stage.tsx": stage },
  titration: { "titration.tsx": titration, "glass-stage.tsx": stage },
  "boiling-flask": { "boiling-flask.tsx": boiling, "glass-stage.tsx": stage },
  "glassware-shelf": { "glassware-shelf.tsx": shelf, "glass-stage.tsx": stage },
};

/** One ready scene in large, with the command and the files it brings. */
export const ScenePage = ({ name, title, line, tall, note }: ReadyScene) => (
  <>
    <Nav />
    <main id="page" className="page grid gap-10 pt-24 pb-24 lg:pt-28">
      <div>
        <h1 className="text-item font-semibold">{title}</h1>
        <p className="mt-3 text-lead text-soft">{line}.</p>
        <NoGlass />
      </div>
      <Scene name={name} tall={tall} className={cn("overflow-hidden rounded-l border border-line", tall ? "h-146 lg:h-132" : "h-[60svh] min-h-90")} />
      {note && <p className="text-small text-soft">{note}</p>}
      <SceneCommand name={name} />
      <CodePanel tabs={FILES[name]} />
      <p className="flex flex-wrap gap-x-8 gap-y-3 font-medium">
        <a href={GUIDES.react.href} className="underline decoration-line underline-offset-4 hover:decoration-ink">{GUIDES.react.title}</a>
        {SCENES.filter((scene) => scene.name !== name).map((scene) => (
          <a key={scene.name} href={to(`scenes/${scene.name}/`)} className="underline decoration-line underline-offset-4 hover:decoration-ink">{scene.title}</a>
        ))}
      </p>
    </main>
    <Footer />
  </>
);
