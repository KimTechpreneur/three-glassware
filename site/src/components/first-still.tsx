import { to } from "@/lib/base.ts";
import { BESIDE } from "@/lib/use-media.ts";

/**
 * The glass of the first screen as it starts, from the first paint until the live glass is there or the page moves.
 * `survey` in `rail.tsx` puts the live one at the same place: the numbers here follow from those there and from the sizes in `stills.mjs`.
 */
export const FirstStill = () => (
  <div
    aria-hidden
    className="first pointer-events-none absolute inset-x-0 top-0 h-lvh overflow-clip transition-[opacity,visibility] duration-300 peer-data-live:invisible peer-data-live:opacity-0 peer-data-moved/flat:invisible peer-data-moved/flat:opacity-0 in-data-flat:hidden"
  >
    {["light", "dark"].map((theme) => (
      <picture key={theme}>
        <source media={BESIDE} srcSet={to(`stills/first-wide-${theme}.webp`)} />
        <img
          src={to(`stills/first-${theme}.webp`)} alt="" loading="lazy" decoding="sync" fetchPriority="high" draggable={false} style={{ display: `var(--in-${theme})` }}
          className="absolute top-0 left-0 h-[950px] w-auto max-w-none md:top-[calc(58lvh-584px)] md:left-3 md:h-[1520px] lg:top-[calc(79lvh-0.79*var(--tall))] lg:left-1/2 lg:h-(--tall) lg:-translate-x-1/2 lg:[--tall:min(100lvh,82.35vw)]"
        />
      </picture>
    ))}
  </div>
);
