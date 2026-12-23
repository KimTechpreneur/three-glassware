import { Suspense, useState } from "react";
import { Footer } from "@/components/footer.tsx";
import { Gauge } from "@/components/gauge.tsx";
import { Nav } from "@/components/nav.tsx";
import { Rail } from "@/components/rail.tsx";
import { Ending } from "@/sections/ending.tsx";
import { Hero } from "@/sections/hero.tsx";
import { Light } from "@/sections/light.tsx";
import { OneNumber } from "@/sections/one-number.tsx";
import { Pour } from "@/sections/pour.tsx";
import { Questions } from "@/sections/questions.tsx";
import { RealSize } from "@/sections/real-size.tsx";
import { Scenes } from "@/sections/scenes.tsx";
import { ShelfSection } from "@/sections/shelf.tsx";
import { Titration } from "@/sections/titration.tsx";
import type { Rail as RailAct } from "@/stage/acts/rail.ts";

export function Home() {
  const [rail, setRail] = useState<RailAct>();
  return (
    <>
      <Rail onAct={setRail} />
      <Gauge rail={rail} />
      <Nav />
      <main id="page">
        <div className="page">
          <Hero />
          {/* React wakes the page one boundary at a time, so nobody waits for all of it. */}
          <Suspense><Pour /></Suspense>
          <Suspense><RealSize rail={rail} /></Suspense>
          <Suspense><ShelfSection /></Suspense>
          <Suspense><Titration /></Suspense>
        </div>
        <Suspense><Light rail={rail} /></Suspense>
        <div className="page">
          <Suspense><OneNumber /></Suspense>
          <Suspense><Scenes /></Suspense>
          <Suspense><Questions /></Suspense>
          <Suspense><Ending /></Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
