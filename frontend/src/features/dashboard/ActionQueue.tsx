import type { ReactNode } from "react";
import { Link } from "../../app/router/Link";
import { Button } from "../../shared/ui/Button";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import type { QueueItem } from "./api";

export interface ActionQueueProps {
  /** Section title (translated). */
  title: string;
  /** Section subtitle (translated). */
  subtitle: string;
  /** The queue items. */
  items: readonly QueueItem[];
  /** When true, shows a skeleton while data loads. */
  loading?: boolean;
  /** Empty message shown when there are no items (translated). */
  emptyMessage?: string;
}

/**
 * An action queue: a section with a title and a list of items, each with an
 * action button or link. Uses logical properties for RTL mirroring.
 */
export function ActionQueue({ title, subtitle, items, loading = false, emptyMessage }: ActionQueueProps) {
  return (
    <section className="action-queue" aria-labelledby={`aq-${title.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="action-queue__header">
        <h2 className="action-queue__title">{loading ? "…" : title}</h2>
        <p className="action-queue__subtitle">{loading ? "…" : subtitle}</p>
      </div>

      {loading || items.length === 0 ? (
        <p className="action-queue__empty">{emptyMessage ?? "—"}</p>
      ) : (
        <ul className="action-queue__list">
          {items.map((item) => (
            <li key={item.id} className="action-queue__item">
              <div className="action-queue__content">
                <div className="action-queue__text">
                  <h3 className="action-queue__item-title">{item.title}</h3>
                  <p className="action-queue__item-subtitle">{item.subtitle}</p>
                </div>
                {item.status && (
                  <StatusBadge kind="event" status={item.status as any} />
                )}
              </div>
              {item.href ? (
                <Link to={item.href} className="action-queue__action">
                  {item.action}
                  <span aria-hidden="true"> →</span>
                </Link>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => {}}>
                  {item.action}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
