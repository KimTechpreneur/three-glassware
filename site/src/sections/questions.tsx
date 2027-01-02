import { Answer } from "@/components/ui/accordion.tsx";
import { stop } from "@/components/rail.tsx";
import { ANSWERS } from "@/content/limits.tsx";

/** What to know before starting. On wide screens it stands across the burette from the ending. */
export const Questions = () => (
  <section id="questions" {...stop(31, 0.4)} className="past waits-[56rem] pt-section md:waits-[42rem] lg:waits-[46rem] lg:col-start-2 lg:pt-44 lg:pl-[max(7rem,13.5svh)]">
    {/* On small screens the tap passes here, which is wider than the tube. */}
    <h2 className="pl-9 text-title font-semibold lg:pl-0">Good to know<span className="lg:hidden"> before you start</span></h2>
    <div className="pt-8 pl-9 lg:pt-5 lg:pl-0">{ANSWERS.map(({ question, answer }, i) => <Answer key={question} question={question} open={!i}>{answer}</Answer>)}</div>
  </section>
);
