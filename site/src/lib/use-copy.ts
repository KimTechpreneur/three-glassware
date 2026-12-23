import { useEffect, useState } from "react";

/** Copies a text, or what a function gives at that moment, and says so for a while. */
export function useCopy(text: string | (() => string)) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = () => {
    const line = typeof text === "string" ? text : text();
    navigator.clipboard.writeText(line).then(() => setCopied(true), () => prompt("Select the line and copy it", line));
  };
  return { copied, copy };
}
