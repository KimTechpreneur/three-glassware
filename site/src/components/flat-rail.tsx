import { useLayoutEffect, useRef } from "react";
import { BENCH, PER_ML, trace, ZERO, type Stop } from "@/stage/path.ts";

/** The drawing is in millimetres, from the zero mark down. */
const ML = PER_ML * 1000;
const END = 50 * ML;
const LINES = Array.from({ length: 51 }, (_, ml) => ml);
const TUBE = `M-9 -55Q-6.7 -53 -6.7 -47V${END + 36}Q-6.7 ${END + 46} -3.4 ${END + 50}V${END + 107}L-1.6 ${END + 127}H1.6L3.4 ${END + 107}V${END + 50}Q6.7 ${END + 46} 6.7 ${END + 36}V-47Q6.7 -53 9 -55`;
/** The flask on the bench. 50 mL stand about 10 mm high in it. */
const FLOOR = (ZERO - BENCH) * 1000;
const FLASK = `M-19 ${FLOOR - 145}Q-17 ${FLOOR - 143} -17 ${FLOOR - 139}V${FLOOR - 107}L-42 ${FLOOR - 13}Q-45 ${FLOOR} -35 ${FLOOR}H35Q45 ${FLOOR} 42 ${FLOOR - 13}L17 ${FLOOR - 107}V${FLOOR - 139}Q17 ${FLOOR - 143} 19 ${FLOOR - 145}`;

/** The burette as a drawing, until the real one is there and in browsers without WebGL. It follows the page in the same way. */
export function FlatRail({ find }: { find: (tall: number) => { stops: Stop[] } }) {
  const paper = useRef<SVGSVGElement>(null), drawing = useRef<SVGGElement>(null), liquid = useRef<SVGRectElement>(null), caught = useRef<SVGRectElement>(null);
  // A layout effect ends before the drawing is gone, so no scroll can come between.
  useLayoutEffect(() => {
    let path: ReturnType<typeof trace> | undefined, tall = 0;
    const draw = () => {
      if (!path) return;
      const { x, middle, scale, reading } = path(scrollY);
      drawing.current!.setAttribute("transform", `translate(${x} ${tall / 2 - (ZERO - middle) * scale}) scale(${scale / 1000})`);
      liquid.current!.setAttribute("y", String(reading * ML));
      caught.current!.setAttribute("y", String(FLOOR - reading * 0.2));
      paper.current!.toggleAttribute("data-moved", scrollY > 4);
    };
    const watcher = new ResizeObserver(() => {
      tall = paper.current!.clientHeight;
      path = trace(find(tall).stops);
      draw();
    });
    const start = () => watcher.observe(document.body);
    // Until the first screen is painted the rest of the page has no sizes. `entry-server.tsx` tells when it has them.
    if ("brief" in document.documentElement.dataset) addEventListener("whole", start);
    else start();
    addEventListener("scroll", draw, { passive: true });
    return () => {
      watcher.disconnect();
      removeEventListener("whole", start);
      removeEventListener("scroll", draw);
    };
  }, [find]);
  return (
    <svg ref={paper} aria-hidden className="peer/flat pointer-events-none fixed inset-x-0 top-0 h-lvh w-full">
      <clipPath id="tube"><path d={TUBE} /></clipPath>
      <clipPath id="flask"><path d={FLASK} /></clipPath>
      <g ref={drawing} transform="scale(0)">
        <rect ref={liquid} x="-9" width="18" height="600" clipPath="url(#tube)" className="fill-liquid" />
        <rect ref={caught} x="-45" width="90" height="20" clipPath="url(#flask)" className="fill-liquid" />
        <path d={TUBE + FLASK} fill="none" strokeWidth="0.5" className="stroke-soft" />
        <path d={LINES.map((ml) => `M0.6 ${ml * ML}H7`).join("")} strokeWidth="0.35" className="stroke-ink" />
        {LINES.map((ml) => <text key={ml} x="-0.6" y={ml * ML + 1.2} fontSize="3.4" textAnchor="end" className="fill-ink">{ml}</text>)}
        <rect x="-22" y={END + 59.5} width="44" height="11" rx="2.5" className="fill-ink" />
      </g>
    </svg>
  );
}
