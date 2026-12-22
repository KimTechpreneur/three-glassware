import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { routeAt } from "./routes.tsx";
import "./styles/app.css";

const root = document.getElementById("root")!;
const app = <App route={routeAt(location.pathname.slice(import.meta.env.BASE_URL.length))} />;

// The development server sends an empty page, and the built site one that is already written out.
if (root.childElementCount) hydrateRoot(root, app);
else createRoot(root).render(app);
