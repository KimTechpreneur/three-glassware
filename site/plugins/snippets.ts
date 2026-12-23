import { readFile } from "node:fs/promises";
import { createCssVariablesTheme, createHighlighter } from "shiki";
import type { Plugin } from "vite";

const QUERY = "?snippet";
/** Lines above this one only keep the type checker happy. */
const CUT = "// ---cut---\n";

/** Lets a page import `file.ts?snippet` as its text and its highlighted HTML, so no highlighter reaches the browser. */
export function snippets(): Plugin {
  const theme = createCssVariablesTheme({ variablePrefix: "--code-" });
  const highlighter = createHighlighter({ themes: [theme], langs: ["ts", "tsx"] });
  return {
    name: "snippets",
    enforce: "pre",
    async load(id) {
      if (!id.endsWith(QUERY)) return;
      const file = id.slice(0, -QUERY.length);
      this.addWatchFile(file);
      const source = (await readFile(file, "utf8")).replaceAll("\r\n", "\n");
      const text = source.slice(source.indexOf(CUT) + (source.includes(CUT) ? CUT.length : 1)).trim();
      const html = (await highlighter).codeToHtml(text, { lang: file.endsWith("x") ? "tsx" : "ts", theme: theme.name!, tabindex: false });
      return `export default ${JSON.stringify({ text, html })}`;
    },
  };
}
