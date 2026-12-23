/** A piece of code as text to copy and as highlighted HTML. */
export interface Snippet { text: string; html: string }

/** Values by the word that stands for them in the snippets, such as `VOLUME`. Lines with a word that has no value are left out. */
export type Values = Record<string, string | undefined>;

/** Writes names in place of others in a snippet. */
export function rename({ text, html }: Snippet, names: Record<string, string>): Snippet {
  const swap = (code: string) => Object.entries(names).reduce((now, [from, to]) => now.replaceAll(new RegExp(`\\b${from}\\b`, "g"), to), code);
  return { text: swap(text), html: swap(html) };
}

/** Fills in the values. `write` says how each one looks. */
export function fill(code: string, values: Values, write = (value: string) => value) {
  const words = Object.keys(values), missing = words.filter((word) => values[word] === undefined);
  const lines = code.split("\n").filter((line) => !missing.some((word) => line.includes(word)));
  return words.reduce((now, word) => now.replaceAll(word, () => write(values[word] ?? "")), lines.join("\n"));
}
