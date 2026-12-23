import { renderToString } from "react-dom/server";
import { App } from "./app.tsx";
import { HOME, to } from "./lib/base.ts";
import { BESIDE } from "./lib/use-media.ts";
import { ROUTES, type Route } from "./routes.ts";

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** The picture of the first screen has to be there with the first words. Its theme is known before the page is. */
const FIRST = `<script>document.head.insertAdjacentHTML("beforeend", \`<link rel="preload" as="image" fetchpriority="high" href="${to("stills/first")}\${matchMedia("${BESIDE}").matches ? "-wide" : ""}-\${document.documentElement.dataset.theme}.webp">\`);</script>`;

const head = ({ path, title, description, hidden }: Route) => `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    ${hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${HOME}${path}">`}
    <meta property="og:type" content="website">
    <meta property="og:title" content="${escape(title)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${HOME}${path}">
    <meta property="og:image" content="${HOME}card.png">
    <meta property="og:image:alt" content="The same flask and beaker of pink liquid on a light and on a dark background, with a burette between them.">
    <meta name="twitter:card" content="summary_large_image">${path ? "" : `\n    ${FIRST}`}`;

/** Every page as the file it is written to, its head, its body and the files that it needs next. */
export const render = () => Promise.all(ROUTES.map(async (route) => ({
  file: route.path.endsWith(".html") ? route.path : `${route.path}index.html`,
  head: head(route),
  soon: route.soon,
  body: renderToString(<App page={await route.page()} />),
})));

