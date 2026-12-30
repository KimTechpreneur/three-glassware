import { lazy, Suspense, useContext, useEffect, useRef, useState, type ComponentType } from "react";
import type { SceneName } from "@/content/scenes.ts";
import { useStayed } from "@/lib/use-stayed.ts";
import { cn } from "@/lib/utils.ts";
import { StageContext } from "@/stage/open-stage.ts";
import { Still } from "./still.tsx";

/** The same files that the registry puts into a project. */
const PARTS: Record<SceneName, ComponentType<{ className?: string }>> = {
  "pouring-beaker": lazy(async () => ({ default: (await import("../../../registry/pouring-beaker.tsx")).PouringBeaker })),
  titration: lazy(async () => ({ default: (await import("../../../registry/titration.tsx")).Titration })),
  "boiling-flask": lazy(async () => ({ default: (await import("../../../registry/boiling-flask.tsx")).BoilingFlask })),
  "glassware-shelf": lazy(async () => ({ default: (await import("../../../registry/glassware-shelf.tsx")).GlasswareShelf })),
};

/** A ready scene. It brings a canvas of its own, so it stays a picture until somebody looks at it. */
export function Scene({ name, className }: { name: SceneName; className?: string }) {
  const box = useRef<HTMLDivElement>(null), stage = useContext(StageContext), [able, setAble] = useState(false), live = useStayed(box, able), Part = PARTS[name];
  useEffect(() => void stage?.then((open) => setAble(!!open)), [stage]);

  const still = <Still name={name} />;
  return <div ref={box} data-still={name} data-live={live ? "" : undefined} className={cn("relative overflow-clip bg-page", className)}>{live ? <Suspense fallback={still}><Part className="h-full" /></Suspense> : still}</div>;
}
