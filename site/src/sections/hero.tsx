import { NoGlass } from "@/components/no-glass.tsx";
import { stop } from "@/components/rail.tsx";
import { Still } from "@/components/still.tsx";
import { Button } from "@/components/ui/button.tsx";
import { CommandLine } from "@/components/ui/command-line.tsx";
import { INSTALL } from "@/content/commands.ts";
import { GUIDES } from "@/content/guides.ts";
import { to } from "@/lib/base.ts";

/** The first screen. Its glass belongs to the page, so there are only words here. */
export const Hero = () => (
  <section {...stop(0)} className="beside relative flex min-h-svh flex-col pt-[24.5rem] pb-10 md:justify-end md:pt-0 md:pb-12 lg:justify-center lg:pt-16 lg:pb-0">
    <h1 className="max-w-[11ch] text-display font-semibold">Lab glassware that knows how much it holds</h1>
    <p className="mt-6 max-w-[27.5rem] text-lead text-soft lg:mt-8">
      For chemistry labs, lessons and games made with Three.js. Set a volume in&nbsp;mL and the liquid finds its height. Tip the glass and it pours. <span className="max-md:hidden">Open a tap a little and it drips.</span>
    </p>
    <div className="mt-6 flex flex-wrap gap-3 lg:mt-8">
      <Button asChild><a href={GUIDES.start.href}>Start with the guide</a></Button>
      <Button asChild kind="line"><a href={to("items/")}>See the items</a></Button>
    </div>
    <CommandLine command={INSTALL} label="Copy the install command" className="mt-4" />
    <NoGlass className="mt-6 max-w-[27.5rem]" />
    <div className="absolute inset-x-0 top-14 -z-10 hidden h-88 overflow-clip mask-radial-[closest-side] mask-radial-from-50% in-data-flat:block md:left-1/4 md:h-1/2 lg:left-1/2 lg:h-3/4"><Still name="pouring" /></div>
    <p className="sr-only">A beaker fills a 50 mL burette with pink liquid.</p>
  </section>
);
