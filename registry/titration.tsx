"use client";

import { useRef, useState, type ComponentRef } from "react";
import { Solution } from "three-glassware";
import { Burette, ConicalFlask, Held, Pour, Stand, useVessel } from "three-glassware/react";
import { Dial, GlassStage } from "./glass-stage";

/** Height of the stand's plate, of the burette's tip, and of the clamp above that tip, in metres. */
const PLATE = 0.008;
const TIP = PLATE + 0.16;
const GRIP = 0.11;
/** The pH at which phenolphthalein starts to show. */
const PINK = 8.2;

/** 25 mL of acid with a few drops of indicator, and a base of 0.1 mol/L to add to it. */
function Experiment({ onRestart }: { onRestart: () => void }) {
  const burette = useRef<ComponentRef<typeof Burette>>(null), flask = useRef<ComponentRef<typeof ConicalFlask>>(null);
  const [acid] = useState(() => new Solution({ HCl: 0.1 }, 25).drip("phenolphthalein"));
  const [base] = useState(() => new Solution({ NaOH: 0.1 }, 50));
  const [open, setOpen] = useState(0);
  const added = useVessel(burette, (it) => it.reading.toFixed(2));
  const pH = useVessel(flask, (it) => (it.contents as Solution).pH.toFixed(2));

  return (
    <>
      <GlassStage
        // Nothing here moves until the reader opens the tap, so there is nothing to hold still.
        play
        label="A burette on a stand drips base into a conical flask of acid"
        view={{ width: 0.22, height: 0.36, centre: [0, 0.145] }}
      >
        {() => (
          <>
            <Stand>
              <Held at={TIP} grip={GRIP}>
                <Burette ref={burette} contents={base} reading={0} open={open} />
              </Held>
              <Held>
                <ConicalFlask ref={flask} contents={acid} />
              </Held>
            </Stand>
            <Pour from={burette} to={flask} />
          </>
        )}
      </GlassStage>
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
