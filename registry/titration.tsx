"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, useState, type ComponentRef, type RefObject } from "react";
import { MathUtils, PerspectiveCamera } from "three";
import { Solution } from "three-glassware";
import { Burette, ConicalFlask, Held, Pour, Stand, useVessel } from "three-glassware/react";
import { Dial, GlassStage, useThemeColor } from "./glass-stage";

/** Height of the burette's tip and of the clamp above that tip, in metres. */
const TIP = 0.122;
const GRIP = 0.14;
/** The close look at the scale: its size in pixels, how far its left side is from the middle, how much of the tube it shows, and from how far away, in metres. */
const LOOK = { width: 96, height: 352, left: 160, tall: 0.07 };
const AWAY = 0.6;
/** How far the flask stands to the right of the middle, in pixels. */
const ASIDE = 48;
/** The pH at which phenolphthalein starts to show. */
const PINK = 8.2;

/** Draws the flask, and beside it the scale at eye level, which is how a burette is read. */
function Cameras({ burette }: { burette: RefObject<ComponentRef<typeof Burette> | null> }) {
  // It sees no further than the tube, so the rod of the stand stays out.
  const [eye] = useState(() => new PerspectiveCamera(MathUtils.radToDeg(LOOK.tall / AWAY), LOOK.width / LOOK.height, 0.01, AWAY + 0.02));
  useFrame(({ gl, scene, camera, size: { width, height } }) => {
    (camera as PerspectiveCamera).setViewOffset(width, height, -ASIDE, 0, width, height);
    gl.render(scene, camera);
    if (!burette.current) return;
    const place = [width / 2 - LOOK.left, (height - LOOK.height) / 2, LOOK.width, LOOK.height] as const;
    eye.position.set(0, burette.current.level, AWAY);
    gl.setViewport(...place);
    gl.setScissor(...place);
    gl.setScissorTest(true);
    gl.render(scene, eye);
    gl.setScissorTest(false);
    gl.setViewport(0, 0, width, height);
  }, 1);
  return null;
}

/** 25 mL of acid with a few drops of indicator, and a base of 0.1 mol/L to add to it. */
function Experiment({ onRestart }: { onRestart: () => void }) {
  const burette = useRef<ComponentRef<typeof Burette>>(null), flask = useRef<ComponentRef<typeof ConicalFlask>>(null);
  const [acid] = useState(() => new Solution({ HCl: 0.1 }, 25).drip("phenolphthalein"));
  const [base] = useState(() => new Solution({ NaOH: 0.1 }, 50));
  const [open, setOpen] = useState(0), ink = useThemeColor("--foreground"), page = useThemeColor("--background");
  const added = useVessel(burette, (it) => it.reading.toFixed(2));
  const pH = useVessel(flask, (it) => (it.contents as Solution).pH.toFixed(2));

  return (
    <>
      <div className="relative">
        <GlassStage
          // Nothing here moves until the reader opens the tap, so there is nothing to hold still.
          play
          label="A burette on a stand drips base into a conical flask of acid, with a close look at its scale"
          view={{ width: 0.14, height: 0.21, centre: [0, 0.1] }}
        >
          {() => (
            <>
              {/* With this the marks know what is behind them, and stay easy to read in the dark. */}
              <color attach="background" args={[page]} />
              <Stand>
                <Held at={TIP} grip={GRIP}>
                  <Burette ref={burette} contents={base} reading={0} open={open} marks={ink} />
                </Held>
                <Held>
                  <ConicalFlask ref={flask} args={[100]} contents={acid} marks={ink} />
                </Held>
              </Stand>
              <Pour from={burette} to={flask} />
              <Cameras burette={burette} />
            </>
          )}
        </GlassStage>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-y-1/2 rounded-md border"
          style={{ width: LOOK.width, height: LOOK.height, marginLeft: -LOOK.left }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t p-4">
        {/* Past half open, the last drops are gone before anyone can stop. */}
        <Dial label="Tap" value={open} max={0.5} step={0.01} onChange={setOpen} />
        <p className="text-sm tabular-nums text-foreground">
          {added ?? "0.00"} mL added, pH {pH ?? "1.00"}
        </p>
        <button type="button" onClick={onRestart} className="h-11 rounded-md border px-3 text-sm text-foreground hover:bg-muted">
          Start again
        </button>
        <p role="status" className="w-full text-sm text-muted-foreground">
          {Number(pH) >= PINK ? "The flask has turned pink. Close the tap and note how much you added." : "Open the tap and watch for pink."}
        </p>
      </div>
    </>
  );
}

export function Titration({ className }: { className?: string }) {
  const [round, setRound] = useState(0);
  return (
    <div className={className}>
      <Experiment key={round} onRestart={() => setRound(round + 1)} />
    </div>
  );
}
