"use client";

import { useRef, useState, type ComponentRef } from "react";
import { Bubbles, BunsenBurner, Flame, Held, RoundBottomFlask, Stand, Steam } from "three-glassware/react";
import { Dial, GlassStage, useThemeColor } from "./glass-stage";

/** Height of the burner's mouth above its foot, and of the flask's floor above the bench, in metres. */
const MOUTH = 0.155;
const FLASK = 0.21;

function Bench({ heat, color }: { heat: number; color: string }) {
  const flask = useRef<ComponentRef<typeof RoundBottomFlask>>(null), ink = useThemeColor("--foreground");
  return (
    <>
      <Stand>
        <Held>
          <BunsenBurner gas={heat}>
            <Flame position={[0, MOUTH, 0]} gas={heat} air={0.6} roof={flask} />
          </BunsenBurner>
        </Held>
        <Held at={FLASK}>
          <RoundBottomFlask ref={flask} defaultVolume={140} color={color} marks={ink} />
        </Held>
      </Stand>
      <Bubbles vessel={flask} rate={heat} />
      <Steam vessel={flask} rate={heat} />
    </>
  );
}

export function BoilingFlask({ color, className }: { color?: string; className?: string }) {
  const theme = useThemeColor("--primary", "#5b9dff");
  const [heat, setHeat] = useState(0.8);
  const [turned, setTurned] = useState(false);
  return (
    <div className={className}>
      <GlassStage
        play={turned}
        className="h-112"
        label="Water boiling in a round flask that a stand holds over a burner"
        view={{ width: 0.22, height: 0.46, centre: [0, 0.2] }}
      >
        {() => <Bench heat={heat} color={color ?? theme} />}
      </GlassStage>
      <div className="flex border-t p-4">
        <Dial
          label="Heat"
          value={heat}
          max={1}
          step={0.05}
          onChange={(value) => {
            setHeat(value);
            setTurned(true);
          }}
        />
      </div>
    </div>
  );
}
