import type { ReactNode } from "react";

export interface KpiCardProps {
  /** The label shown above the number (translated). */
  label: string;
  /** The big number. */
  value: number;
  /** Optional small change indicator (for example "+12%"). */
  delta?: string;
  /** When true, the card shows a skeleton while data loads. */
  loading?: boolean;
}

/**
 * A KPI card: a label with a large number and an optional delta.
 * Uses UI kit design tokens and logical properties so it mirrors in RTL.
 */
export function KpiCard({ label, value, delta, loading = false }: KpiCardProps) {
  return (
    <article className="kpi-card" aria-label={label}>
      <div className="kpi-card__body">
        <p className="kpi-card__label">{loading ? "…" : label}</p>
        <p className="kpi-card__value">{loading ? "–" : value}</p>
        {delta && !loading && <p className="kpi-card__delta">{delta}</p>}
      </div>
    </article>
  );
}
