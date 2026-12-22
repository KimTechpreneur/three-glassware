import { stop } from "@/components/rail.tsx";
import { CommandLine } from "@/components/ui/command-line.tsx";
import { INSTALL } from "@/content/commands.ts";

/** The first screen. Its glass belongs to the page, so there are only words here. */
export const Hero = () => (
  <section {...stop(0)} className="beside flex min-h-svh flex-col pt-[24.5rem] pb-10 md:justify-end md:pt-0 md:pb-24 lg:justify-center lg:pt-16 lg:pb-0">
    <h1 className="max-w-[11ch] text-display font-semibold">Lab glassware that knows how much it holds</h1>
    <p className="mt-6 max-w-[27.5rem] text-lead text-soft lg:mt-8">
      For <span className="max-md:hidden">chemistry labs, lessons and games made with </span>Three.js. Set a volume in&nbsp;mL and the liquid finds its height. Tip the glass and it pours. Open a tap a little and it drips.
    </p>
    <CommandLine command={INSTALL} label="Copy the install command" className="mt-8 lg:mt-10" />
    <p className="sr-only">A beaker fills a 50 mL burette with pink liquid.</p>
  </section>
);
