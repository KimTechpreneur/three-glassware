import { StageProvider } from "@/components/stage-provider.tsx";
import type { Route } from "@/routes.tsx";

export const App = ({ route }: { route: Route }) => <StageProvider>{route.page}</StageProvider>;
