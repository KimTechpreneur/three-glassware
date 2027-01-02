import { Intro } from "@/components/intro.tsx";
import { stop } from "@/components/rail.tsx";
import { SceneChooser } from "@/components/scene-chooser.tsx";

export const Scenes = () => (
  <section id="scenes" {...stop(10)} className="waits-[64rem] pt-section md:waits-[57rem] wide:waits-[52rem]">
    <Intro title="Ready scenes">Each one is a React component that you own. One command puts the file in your project.</Intro>
    <SceneChooser />
  </section>
);
