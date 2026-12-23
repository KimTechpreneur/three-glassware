import { SceneChooser } from "@/components/scene-chooser.tsx";
import { stop } from "@/components/rail.tsx";

export const Scenes = () => (
  <section id="scenes" {...stop(42)} className="pt-section">
    <div className="beside pb-10 lg:pb-14">
      <h2 className="text-title font-semibold">Ready scenes</h2>
      <p className="mt-5 max-w-[27.5rem] text-lead text-soft">Each one is a React component that you own. One command puts the file in your project.</p>
    </div>
    <SceneChooser />
  </section>
);
