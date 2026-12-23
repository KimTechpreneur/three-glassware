import { CodePanel } from "@/components/code-panel.tsx";
import { Footer } from "@/components/footer.tsx";
import { Nav } from "@/components/nav.tsx";
import { NoGlass } from "@/components/no-glass.tsx";
import { SceneCommand } from "@/components/scene-command.tsx";
import { Scene } from "@/components/scene.tsx";
import { GUIDES } from "@/content/guides.ts";
import { SCENES, type ReadyScene } from "@/content/scenes.ts";
import { to } from "@/lib/base.ts";

/** One ready scene in large, with the command and the files it brings. */
export const ScenePage = ({ name, title, line, files }: ReadyScene) => (
  <>
    <Nav />
    <main id="page" className="page grid gap-10 pt-24 pb-24 lg:pt-28">
      <div>
        <h1 className="text-item font-semibold">{title}</h1>
        <p className="mt-3 text-lead text-soft">{line}.</p>
        <NoGlass />
      </div>
      <Scene name={name} className="h-[60svh] min-h-90 overflow-hidden rounded-l border border-line" />
      <SceneCommand name={name} />
      <CodePanel tabs={files} />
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
