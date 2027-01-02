"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ComponentRef } from "react";
import { Vector3 } from "three";
import { Beaker, ConicalFlask, Pour } from "three-glassware/react";
import { GlassStage, useThemeColor } from "./glass-stage";

/** Volumes are in mL. */
const FULL = 150;
const ENOUGH = 120;
/** Where the beaker's lip stays: just above the mouth of the flask. */
const LIP = new Vector3(0.006, 0.172, 0);
/** How far the beaker is tipped in the still picture, and where each pour starts, in radians. */
const POURING = 0.75;
const READY = 0.3;

function Bench({ color, moving }: { color: string; moving: boolean }) {
  const beaker = useRef<ComponentRef<typeof Beaker>>(null), flask = useRef<ComponentRef<typeof ConicalFlask>>(null);
  const ink = useThemeColor("--foreground");
  const turn = useRef({ angle: moving ? READY : POURING, rested: 0 });

  // In place before the first picture, so the liquid starts at rest.
  useLayoutEffect(() => { beaker.current?.tip(turn.current.angle, LIP); }, []);

  useFrame((_, seconds) => {
    const from = beaker.current, to = flask.current, now = turn.current;
    if (!from || !to) return;
    if (moving) {
      const dt = Math.min(seconds, 0.1);
      if (to.volume < ENOUGH) {
        // Tips further only while the stream is thin, as a careful hand would.
        if (from.outflow < 14) now.angle += dt * 0.45;
      } else if (now.angle > 0) {
        now.angle = Math.max(0, now.angle - dt * 1.4);
      } else if ((now.rested += dt) > 2.5) {
        from.volume = FULL;
        to.volume = 0;
        now.angle = READY;
        now.rested = 0;
      }
    }
    from.tip(now.angle, LIP);
  });

  return (
    <>
      <Beaker ref={beaker} defaultVolume={FULL} color={color} marks={ink} />
      <ConicalFlask ref={flask} color={color} marks={ink} />
      <Pour from={beaker} to={flask} />
    </>
  );
}

export function PouringBeaker({ color, className }: { color?: string; className?: string }) {
  const theme = useThemeColor("--primary", "#2f6bff");
  return (
    <GlassStage
      className={className}
      label="A beaker pours liquid into a conical flask"
      view={{ width: 0.22, height: 0.3, centre: [0.035, 0.12] }}
    >
      {(moving) => <Bench color={color ?? theme} moving={moving} />}
    </GlassStage>
  );
}
