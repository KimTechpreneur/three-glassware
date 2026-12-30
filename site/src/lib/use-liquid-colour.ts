import { useEffect } from "react";
import { fillOf, useLiquid, useTheme, type Theme } from "./look.ts";

/** Keeps the liquid of an act in the colour that the visitor chose for the page. `theme` is for places with a theme of their own. */
export function useLiquidColour(act: { colour: string } | undefined, theme?: Theme) {
  const page = useTheme(), colour = fillOf(useLiquid(), theme ?? page);
  useEffect(() => {
    if (act) act.colour = colour;
  }, [act, colour]);
}
