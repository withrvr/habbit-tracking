import { lazy } from "../../ui/lazy";

/** The first page, for every screen without habits: nobody who has some fetches it. */
export const FirstStart = lazy(() => import("./Onboarding"));
