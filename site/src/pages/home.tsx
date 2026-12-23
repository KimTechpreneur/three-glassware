import { useState } from "react";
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
      <Nav gap />
      <main id="page">
        <div className="page">
          <Hero />
          <Pour />
          <RealSize rail={rail} />
          <ShelfSection />
          <Titration />
        </div>
        <Light rail={rail} />
        <div className="page">
          <OneNumber />
          <Scenes />
          <Questions />
          <Ending />
        </div>
      </main>
      <Footer />
    </>
  );
}
