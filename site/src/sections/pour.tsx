import { Playground } from "@/components/playground.tsx";
import { stop } from "@/components/rail.tsx";

/** Hands the glass over to the visitor. */
export const Pour = () => (
  <section {...stop(5)} className="waits-[77rem] pt-16 md:waits-[74rem] lg:waits-[54rem]">
    <Playground>
      <div>
        <h2 className="text-title font-semibold">A full beaker pours early</h2>
        <p className="mt-5 max-w-[27.5rem] text-lead text-soft">
          With 150&nbsp;mL inside, it starts at 54&nbsp;degrees. With 50&nbsp;mL, you have to tip it to 72. Nobody typed those angles in. They follow from the shape. Pick up the beaker and pour, or move the scale for an exact angle.
        </p>
      </div>
    </Playground>
  </section>
);
