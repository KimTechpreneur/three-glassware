import { useEffect, useRef } from "react";
import { PER_ML, trace, ZERO, type Stop } from "@/stage/path.ts";

/** The drawing is in millimetres, from the zero mark down. */
const ML = PER_ML * 1000;
const END = 50 * ML;
const LINES = Array.from({ length: 51 }, (_, ml) => ml);
const TUBE = `M-9 -42Q-6.7 -40 -6.7 -34V${END + 12}L-3 ${END + 34}V${END + 60}L-1.2 ${END + 106}H1.2L3 ${END + 60}V${END + 34}L6.7 ${END + 12}V-34Q6.7 -40 9 -42`;

/** The burette as a drawing, until the real one is there and in browsers without WebGL. It follows the page in the same way. */
export function FlatRail({ find }: { find: (tall: number) => { stops: Stop[] } }) {
  const paper = useRef<SVGSVGElement>(null), drawing = useRef<SVGGElement>(null), liquid = useRef<SVGRectElement>(null);
  useEffect(() => {
    const tall = () => paper.current!.clientHeight;
    let path: ReturnType<typeof trace> | undefined;
    const draw = () => {
      if (!path) return;
      const { x, middle, scale, reading } = path(scrollY);
      drawing.current!.setAttribute("transform", `translate(${x} ${tall() / 2 - (ZERO - middle) * scale}) scale(${scale / 1000})`);
      liquid.current!.setAttribute("y", String(reading * ML));
      paper.current!.toggleAttribute("data-moved", scrollY > 4);
    };
    const watcher = new ResizeObserver(() => {
      // Until the first screen is painted the rest of the page has no sizes yet.
      if ("brief" in document.documentElement.dataset) return;
      path = trace(find(tall()).stops);
      draw();
    });
    watcher.observe(document.body);
    addEventListener("scroll", draw, { passive: true });
    return () => {
      watcher.disconnect();
      removeEventListener("scroll", draw);
    };
  }, [find]);
  return (
    <svg ref={paper} aria-hidden className="peer/flat pointer-events-none fixed inset-x-0 top-0 h-lvh w-full">
      <clipPath id="tube"><path d={TUBE} /></clipPath>
      <g ref={drawing} transform="scale(0)">
        <rect ref={liquid} x="-9" width="18" height="600" clipPath="url(#tube)" className="fill-liquid" />
        <path d={TUBE} fill="none" strokeWidth="0.5" className="stroke-soft" />
        <path d={LINES.map((ml) => `M0.6 ${ml * ML}H7`).join("")} strokeWidth="0.35" className="stroke-ink" />
        {LINES.map((ml) => <text key={ml} x="-0.6" y={ml * ML + 1.2} fontSize="3.4" textAnchor="end" className="fill-ink">{ml}</text>)}
        <rect x="-22" y={END + 44} width="44" height="11" rx="2.5" className="fill-ink" />
      </g>
    </svg>
  );
}
