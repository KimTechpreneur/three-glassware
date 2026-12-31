import { useState } from "react";
import { Footer } from "@/components/footer.tsx";
import { Gauge } from "@/components/gauge.tsx";
import { Nav } from "@/components/nav.tsx";
import { Rail, RailContext } from "@/components/rail.tsx";
import { asleep } from "@/lib/asleep.tsx";
import { later } from "@/lib/later.ts";
import { Ending } from "@/sections/ending.tsx";
import { Hero } from "@/sections/hero.tsx";
import { Items } from "@/sections/items.tsx";
import { Light } from "@/sections/light.tsx";
import { OneNumber } from "@/sections/one-number.tsx";
import { Pour } from "@/sections/pour.tsx";
import { Questions } from "@/sections/questions.tsx";
import { Scenes } from "@/sections/scenes.tsx";
import { Titration } from "@/sections/titration.tsx";
import type { Rail as RailAct } from "@/stage/acts/rail.ts";

const [PourPart, ScenesPart, ItemsPart, TitrationPart, LightPart, NumberPart, QuestionsPart, EndingPart] = [Pour, Scenes, Items, Titration, Light, OneNumber, Questions, Ending].map(asleep);

export function Home() {
  const [rail] = useState(() => later<RailAct>());
  return (
    <RailContext value={rail.ended}>
      <Rail onAct={rail.end} />
      <Gauge />
      <Nav />
      <main id="page">
        <div className="page">
          <Hero />
          <PourPart />
          <ScenesPart />
        </div>
        <ItemsPart />
        <div className="page"><TitrationPart /></div>
        <LightPart />
        <div className="page">
          <NumberPart />
          <div className="lg:grid lg:grid-cols-2">
            <QuestionsPart />
            <EndingPart />
          </div>
        </div>
      </main>
      <Footer />
    </RailContext>
  );
}
