import { useEffect, useState } from "react";

/** Copies a text, or what a function gives at that moment, and says so for a while. */
export function useCopy(text: string | (() => string)) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return { copied, copy: () => navigator.clipboard.writeText(typeof text === "string" ? text : text()).then(() => setCopied(true)) };
}
