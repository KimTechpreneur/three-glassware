import { lazy, Suspense, useCallback, useContext, useEffect, useRef, useState, type ComponentType } from "react";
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

/** Tells when a ready scene has drawn its first frame. */
const Drawn = lazy(async () => {
  const { addAfterEffect } = await import("@react-three/fiber");
  return { default: ({ tell }: { tell: () => void }) => { useEffect(() => addAfterEffect(tell), [tell]); return null; } };
});

/** A ready scene. It brings a canvas of its own, which holds up a phone, so there it stays a picture until somebody presses the button. Elsewhere a look is enough. */
export function Scene({ name, tall, className }: { name: SceneName; tall?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null), stage = useContext(StageContext), touch = useMedia("(hover: none)"), calm = useCalm(), Part = PARTS[name];
  const [able, setAble] = useState(false), [live, setLive] = useState(false), [drawn, setDrawn] = useState(false), stayed = useStayed(box, able && !touch);
  useEffect(() => void stage?.then((open) => setAble(!!open)), [stage]);
  useEffect(() => { if (stayed) void idle().then(() => setLive(true)); }, [stayed]);

  const tell = useCallback(() => setDrawn(true), []), play = () => {
    setLive(true);
    // The button leaves, and the place in the page must not.
    box.current!.focus({ preventScroll: true });
  };
  return (
    <div ref={box} tabIndex={-1} data-still={name} data-live={drawn ? "" : undefined} className={cn("relative overflow-clip bg-page", className)}>
      {live && <Suspense><Part className="h-full" /></Suspense>}
      {/* The canvas is empty until its light and shaders are ready, so the picture covers it until then. */}
      {!drawn && <div className="absolute inset-0 bg-page"><Still name={name} className={tall ? "h-96" : "w-full object-contain"} /></div>}
      {live && !drawn && <Suspense><Drawn tell={tell} /></Suspense>}
      {/* With less motion the scene opens at rest and has a play button of its own. */}
      {able && touch && !live && <Button kind="line" size="s" onClick={play} className="absolute right-3 bottom-3">{calm ? "Open" : "Play"}</Button>}
    </div>
  );
}
