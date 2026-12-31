import { lazy, Suspense, useContext, useEffect, useRef, useState, type ComponentType } from "react";
import type { SceneName } from "@/content/scenes.ts";
import { idle } from "@/lib/idle.ts";
import { useCalm, useMedia } from "@/lib/use-media.ts";
import { useStayed } from "@/lib/use-stayed.ts";
import { cn } from "@/lib/utils.ts";
import { StageContext } from "@/stage/open-stage.ts";
import { Still } from "./still.tsx";
import { Button } from "./ui/button.tsx";

/** The same files that the registry puts into a project. */
const PARTS: Record<SceneName, ComponentType<{ className?: string }>> = {
  "pouring-beaker": lazy(async () => ({ default: (await import("../../../registry/pouring-beaker.tsx")).PouringBeaker })),
  titration: lazy(async () => ({ default: (await import("../../../registry/titration.tsx")).Titration })),
  "boiling-flask": lazy(async () => ({ default: (await import("../../../registry/boiling-flask.tsx")).BoilingFlask })),
  "glassware-shelf": lazy(async () => ({ default: (await import("../../../registry/glassware-shelf.tsx")).GlasswareShelf })),
};

/** A ready scene. It brings a canvas of its own, which holds up a phone, so there it stays a picture until somebody presses the button. Elsewhere a look is enough. */
export function Scene({ name, className }: { name: SceneName; className?: string }) {
  const box = useRef<HTMLDivElement>(null), stage = useContext(StageContext), touch = useMedia("(hover: none)"), calm = useCalm(), Part = PARTS[name];
  const [able, setAble] = useState(false), [live, setLive] = useState(false), stayed = useStayed(box, able && !touch);
  useEffect(() => void stage?.then((open) => setAble(!!open)), [stage]);
  useEffect(() => { if (stayed) void idle().then(() => setLive(true)); }, [stayed]);

  const still = <Still name={name} />, play = () => {
    setLive(true);
    // The button leaves, and the place in the page must not.
    box.current!.focus({ preventScroll: true });
  };
  return (
    <div ref={box} tabIndex={-1} data-still={name} data-live={live ? "" : undefined} className={cn("relative overflow-clip bg-page", className)}>
      {live ? <Suspense fallback={still}><Part className="h-full" /></Suspense> : still}
      {/* With less motion the scene opens at rest and has a play button of its own. */}
      {able && touch && !live && <Button kind="line" size="s" onClick={play} className="absolute right-3 bottom-3">{calm ? "Open" : "Play"}</Button>}
    </div>
  );
}
