import { StageProvider } from "@/components/stage-provider.tsx";
import type { ReactNode } from "react";

export const App = ({ page }: { page: ReactNode }) => <StageProvider>{page}</StageProvider>;
