import type { ComponentType } from "react";

/**
 * Creates a temporary page for a feature that is not built yet.
 * It disappears automatically when the feature registers its own route.
 */
export function createPlaceholderPage(title: string, owner: string): ComponentType {
  function PlaceholderPage() {
    return (
      <section>
        <h1 className="app-page-title">{title}</h1>
        <p className="app-page-subtitle">
          Placeholder page. It will be replaced by {owner}: that feature only needs to register a
          route with the same id in its own <code>routes.tsx</code>.
        </p>
      </section>
    );
  }
  PlaceholderPage.displayName = `Placeholder(${title})`;
  return PlaceholderPage;
}
