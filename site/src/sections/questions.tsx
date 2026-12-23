import { Answer } from "@/components/ui/accordion.tsx";
import { stop } from "@/components/rail.tsx";
import { ANSWERS } from "@/content/limits.tsx";

/** What to know before starting. The words stand on the other side of the burette from the headline. */
export const Questions = () => (
  <section id="questions" {...stop(46, 0.4)} className="past grid pt-section lg:grid-cols-2">
    <h2 className="text-title font-semibold lg:max-w-[27rem]">Good to know before you start</h2>
    <div className="pt-8 lg:pt-2 lg:pl-28">{ANSWERS.map(({ question, answer }, i) => <Answer key={question} question={question} open={!i}>{answer}</Answer>)}</div>
  </section>
);
