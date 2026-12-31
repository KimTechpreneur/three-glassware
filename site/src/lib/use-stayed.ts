import { useEffect, useState, type RefObject } from "react";

/** A finger cannot point, so something counts as looked at once it has been in the middle of a page at rest for this long, in milliseconds. */
const STAY = 700;

/** Whether somebody has looked at the element. Once true it stays true. With `on` false it does not watch. */
export function useStayed(box: RefObject<HTMLElement | null>, on = true) {
  const [stayed, setStayed] = useState(false);
  useEffect(() => {
    if (!on || stayed) return;
    let timer = 0, here = false;
    const start = () => {
      clearTimeout(timer);
      if (here) timer = window.setTimeout(() => setStayed(true), STAY);
    };
    const watcher = new IntersectionObserver(([{ isIntersecting }]) => {
      here = isIntersecting;
      start();
    }, { rootMargin: "-25% 0px" });
    watcher.observe(box.current!);
    addEventListener("scroll", start, { passive: true });
    return () => {
      clearTimeout(timer);
      watcher.disconnect();
      removeEventListener("scroll", start);
    };
  }, [box, on, stayed]);
  return stayed;
}
