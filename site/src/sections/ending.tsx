import { stop } from "@/components/rail.tsx";
import { Button } from "@/components/ui/button.tsx";
import { CommandLine } from "@/components/ui/command-line.tsx";
import { INSTALL } from "@/content/commands.ts";
import { GUIDES } from "@/content/guides.ts";
import { REPO } from "@/lib/base.ts";

/** The last screen, where all that was let out stands in the flask. On small screens it is taller, so the tube can move over before the words come. */
export const Ending = () => (
  <section {...stop(50)} className="flex min-h-[150svh] flex-col justify-end lg:row-start-1 lg:min-h-svh lg:justify-center lg:self-end lg:pt-24 lg:pr-25">
    <p className="text-ending font-medium">50.00</p>
    <p className="mt-6 max-w-[min(20rem,100%-10.75rem)] text-lead text-soft">mL let out on your way down, and all of it is in the flask.</p>
    <p className="sr-only">The burette has let out 50 mL into a conical flask.</p>
    <div data-bench className="mt-20 md:mt-24 lg:mt-10">
      <CommandLine command={INSTALL} label="Copy the install command" />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild><a href={GUIDES.start.href}>Start with the guide</a></Button>
        <Button asChild kind="line"><a href={REPO}>View on GitHub</a></Button>
      </div>
    </div>
  </section>
);
