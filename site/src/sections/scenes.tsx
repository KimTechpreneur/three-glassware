import { Intro } from "@/components/intro.tsx";
import { stop } from "@/components/rail.tsx";
import { SceneChooser } from "@/components/scene-chooser.tsx";

export const Scenes = () => (
  <section id="scenes" {...stop(10)} className="pt-section">
    <Intro title="Ready scenes">Each one is a React component that you own. One command puts the file in your project.</Intro>
    <SceneChooser />
  </section>
);
