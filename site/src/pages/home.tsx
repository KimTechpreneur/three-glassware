import { useState } from "react";
import { Footer } from "@/components/footer.tsx";
import { Gauge } from "@/components/gauge.tsx";
import { Nav } from "@/components/nav.tsx";
import { Rail, stop } from "@/components/rail.tsx";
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
        <section {...stop(50)} className="beside flex min-h-svh flex-col justify-center">
          <p className="text-ending font-medium">50.00</p>
          <p className="mt-6 max-w-[20rem] text-lead text-soft">mL let out on your way down, and all of it is in the flask.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
