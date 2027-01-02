"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { Beaker, ConicalFlask } from "three-glassware/react";
import { GlassStage, useThemeColor } from "./glass-stage";

const BOARD = 0.008;

function Shelf({ moving }: { moving: boolean }) {
  const shelf = useRef<Group>(null), time = useRef(0);
  const first = useThemeColor("--chart-1", "#2f6bff"), second = useThemeColor("--chart-2", "#12a594");
  const third = useThemeColor("--chart-3", "#e5484d"), fourth = useThemeColor("--chart-4", "#f5a524");
  const wood = useThemeColor("--muted"), ink = useThemeColor("--foreground");

  useFrame((_, seconds) => {
    if (!moving || !shelf.current) return;
    time.current += Math.min(seconds, 0.1);
    shelf.current.rotation.y = Math.sin(time.current * 0.35) * 0.22;
  });

  return (
    <group ref={shelf}>
      <Beaker volume={150} color={first} marks={ink} position={[-0.165, 0, 0]} />
      <ConicalFlask volume={90} color={second} marks={ink} position={[-0.055, 0, 0]} />
      <ConicalFlask volume={140} color={third} marks={ink} position={[0.055, 0, 0]} />
      <Beaker volume={70} color={fourth} marks={ink} position={[0.155, 0, 0]} />
      <mesh position={[0, -BOARD / 2 - 0.0002, 0]}>
        <boxGeometry args={[0.44, BOARD, 0.11]} />
        <meshStandardMaterial color={wood} roughness={0.7} />
      </mesh>
    </group>
  );
}

export function GlasswareShelf({ className }: { className?: string }) {
  return (
    <GlassStage
      className={className}
      label="Two beakers and two conical flasks with coloured liquid on a shelf"
      view={{ width: 0.48, height: 0.22, centre: [0, 0.062] }}
    >
      {(moving) => <Shelf moving={moving} />}
    </GlassStage>
  );
}
