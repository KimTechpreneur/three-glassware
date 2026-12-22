import { useEffect, useState } from "react";

/** Copies `text` and says so for a moment. */
export function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return { copied, copy: () => navigator.clipboard.writeText(text).then(() => setCopied(true)) };
}
