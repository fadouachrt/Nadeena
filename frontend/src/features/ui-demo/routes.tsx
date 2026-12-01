import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * The UI kit demo is registered only in development, so it is not shipped to
 * users (the build removes it). It is not in the menu: open
 * http://localhost:5173/ui-demo while `npm run dev` is running.
 */
export default defineRoutes(
  import.meta.env.DEV
    ? [
        {
          id: "ui-demo",
          path: "/ui-demo",
          title: "UI kit demo",
          component: lazy(() => import("./UiDemoPage")),
        },
      ]
    : [],
);
