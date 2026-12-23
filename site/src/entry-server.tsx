import { renderToString } from "react-dom/server";
import { App } from "./app.tsx";
import { HOME } from "./lib/base.ts";
import { ROUTES, type Route } from "./routes.ts";

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const head = ({ path, title, description, hidden }: Route) => `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    ${hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${HOME}${path}">`}
    <meta property="og:type" content="website">
    <meta property="og:title" content="${escape(title)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${HOME}${path}">
    <meta property="og:image" content="${HOME}card.png">
    <meta property="og:image:alt" content="The same flask and beaker of pink liquid on a light and on a dark background, with a burette between them.">
    <meta name="twitter:card" content="summary_large_image">`;

/** Every page as the file it is written to, its head and its body. */
export const render = () => Promise.all(ROUTES.map(async (route) => ({
  file: route.path.endsWith(".html") ? route.path : `${route.path}index.html`,
  head: head(route),
  body: renderToString(<App page={await route.page()} />),
})));

