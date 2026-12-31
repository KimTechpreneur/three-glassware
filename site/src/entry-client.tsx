import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { wake } from "./lib/asleep.tsx";
import { routeAt } from "./routes.ts";
import "./styles/app.css";

const root = document.getElementById("root")!;
const app = <App page={await routeAt(location.pathname.slice(import.meta.env.BASE_URL.length)).page()} />;

// The development server sends an empty page, and the built site one that is already written out.
if (root.childElementCount) hydrateRoot(root, app);
else {
  wake();
  createRoot(root).render(app);
}
