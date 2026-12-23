import { useState } from "react";
import { Footer } from "@/components/footer.tsx";
import { Gauge } from "@/components/gauge.tsx";
import { Nav } from "@/components/nav.tsx";
import { Rail, stop } from "@/components/rail.tsx";
import { Ending } from "@/sections/ending.tsx";
import { Hero } from "@/sections/hero.tsx";
import { Pour } from "@/sections/pour.tsx";
import { RealSize } from "@/sections/real-size.tsx";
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
      <main id="page" className="page">
        <Hero />
        <Pour />
        <RealSize rail={rail} />
        <ShelfSection />
        <Titration />
        <section {...stop(38)} className="beside h-[100vh]" />
        <Ending />
      </main>
      <Footer />
    </>
  );
}
