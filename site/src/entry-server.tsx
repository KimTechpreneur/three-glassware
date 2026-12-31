import { renderToString } from "react-dom/server";
import { App } from "./app.tsx";
import { HOME, to } from "./lib/base.ts";
import { BESIDE } from "./lib/use-media.ts";
import { ROUTES, type Route } from "./routes.ts";

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** All sections but the first. */
const LATER = ":is([data-reading]:not([data-reading='0']), [data-row])";

/** The first screen shows with its glass before the browser lays out the rest of the page, unless it has to start further down. */
const FIRST = `<style>[data-brief] ${LATER} { content-visibility: hidden; contain-intrinsic-height: 100rem; }</style>
    <script>
      {
        const { dataset } = document.documentElement, size = matchMedia("${BESIDE}").matches ? "-wide" : "", href = \`${to("stills/first")}\${size}-\${dataset.theme}.webp\`;
        document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "image", fetchPriority: "high", href }));
        if (!location.hash && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
          dataset.brief = "";
          new Promise((done) => {
            addEventListener("load", done);
            // The window does not hear of a picture, but the document does.
            document.addEventListener("load", ({ target }) => target.localName === "img" && done(), true);
          }).then(() => {
            // One part in each frame, because all at once hold up a phone.
            const parts = [...document.querySelectorAll("${LATER}")], next = () => requestAnimationFrame(() => setTimeout(() => {
              // None are here yet when the picture was at hand before the page was read.
              const part = parts.shift();
              if (part) {
                part.style.contentVisibility = "visible";
                return next();
              }
              delete dataset.brief;
              dispatchEvent(new Event("whole"));
            }));
            next();
          });
        }
      }
    </script>`;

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

/** The addresses of all pages that a search may show. */
export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ROUTES.filter(({ hidden }) => !hidden).map(({ path }) => `  <url><loc>${HOME}${path}</loc></url>`).join("\n")}
</urlset>
`;

/** Every page as the file it is written to, its head, its body and the file that it needs next. */
export const render = () => Promise.all(ROUTES.map(async (route) => ({
  file: route.path.endsWith(".html") ? route.path : `${route.path}index.html`,
  head: head(route),
  source: route.source,
  body: renderToString(<App page={await route.page()} />),
})));

