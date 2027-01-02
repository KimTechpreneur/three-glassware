"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NeutralToneMapping, PerspectiveCamera } from "three";
import { studio } from "three-glassware";
import { cn } from "@/lib/utils";

/** What the camera keeps in the picture, in metres. */
export interface View { width: number; height: number; centre: readonly [x: number, y: number] }

/**
 * A colour of your theme, such as `--primary`, in a form Three.js can read. It follows theme changes.
 * Pass a `fallback` to use when the theme colour is a grey, which makes a liquid look like dirty water.
 */
export function useThemeColor(name: string, fallback?: string) {
  const [color, setColor] = useState(fallback ?? "#8a8f98");
  useEffect(() => {
    const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const read = () => {
      const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      // Older themes hold bare HSL numbers.
      pen.fillStyle = CSS.supports("color", value) ? value : `hsl(${value})`;
      pen.clearRect(0, 0, 1, 1);
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
      const grey = Math.max(r, g, b) - Math.min(r, g, b) < 24;
      setColor(grey && fallback ? fallback : `rgb(${r}, ${g}, ${b})`);
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true });
    return () => watch.disconnect();
  }, [name, fallback]);
  return color;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return reduced;
}

function useOnScreen() {
  const ref = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, onScreen] as const;
}

/** Lights the glass and keeps the view in frame, whatever the shape of the box. */
function Room({ width, height, centre: [x, y] }: View) {
  const gl = useThree((state) => state.gl), scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size), invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const light = studio(gl);
    scene.environment = light;
    invalidate();
    return () => {
      scene.environment = null;
      light.dispose();
    };
  }, [gl, scene, invalidate]);

  useEffect(() => {
    const away = Math.max(height, (width * size.height) / size.width) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    camera.position.set(x + away * 0.1, y + away * 0.2, away);
    camera.lookAt(x, y, 0);
    invalidate();
  }, [camera, size, width, height, x, y, invalidate]);

  return null;
}

/**
 * The canvas the scenes share. It stops drawing out of view, and holds still for readers who ask for less motion
 * until they press Play.
 */
export function GlassStage({ view, label, className, play, children }: {
  view: View;
  label: string;
  className?: string;
  /** Moves even for readers who ask for less motion, because they have asked for this. */
  play?: boolean;
  children: (moving: boolean) => ReactNode;
}) {
  const [ref, onScreen] = useOnScreen();
  const reduced = useReducedMotion();
  const [asked, setAsked] = useState(false), page = useThemeColor("--background");
  const moving = !reduced || asked || !!play;

  return (
    <div ref={ref} className={cn("relative h-96 w-full", className)}>
      <Canvas
        role="img"
        aria-label={label}
        dpr={[1, 1.5]}
        camera={{ fov: 30, near: 0.01, far: 10 }}
        gl={{ toneMapping: NeutralToneMapping }}
        frameloop={!onScreen ? "never" : moving ? "always" : "demand"}
      >
        {/* With this the marks know what is behind them, and stay easy to read in the dark. */}
        <color attach="background" args={[page]} />
        <Room {...view} />
        {children(moving)}
      </Canvas>
      {!moving && (
        <button
          type="button"
          onClick={() => setAsked(true)}
          className="absolute bottom-3 right-3 rounded-md border bg-background px-3 py-1.5 text-sm text-foreground hover:bg-muted"
        >
          Play
        </button>
      )}
    </div>
  );
}

/** A slider with its name and value, for hands and keyboards alike. */
export function Dial({ label, value, max, step, onChange }: {
  label: string;
  value: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex min-w-48 flex-1 items-center gap-3 text-sm text-foreground">
      {label}
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="h-11 w-full accent-primary"
      />
      <span className="w-10 text-right tabular-nums text-muted-foreground">{Math.round((value / max) * 100)}%</span>
    </label>
  );
}
