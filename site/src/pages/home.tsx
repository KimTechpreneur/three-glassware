import { useState } from "react";
import { Footer } from "@/components/footer.tsx";
import { Gauge } from "@/components/gauge.tsx";
import { Nav } from "@/components/nav.tsx";
import { Rail, stop } from "@/components/rail.tsx";
import { Ending } from "@/sections/ending.tsx";
import { Hero } from "@/sections/hero.tsx";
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
        <section {...stop(15)} className="beside h-[200vh]" />
        <Ending />
      </main>
      <Footer />
    </>
  );
}
