import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "../../app/router/useRouter";
import { Link } from "../../app/router/Link";
import { getDevAccount } from "../../app/session";
import { useLanguage } from "../../app/i18n";
import { dashboardTranslations } from "./translations";
import { fetchDashboardData, computeKpis, buildLeaderQueues, type DashboardResult } from "./api";
import { KpiCard } from "./KpiCard";
import "./dashboard.css";

const DEFAULT_RANGE_MONTHS = 4;

/**
 * Department Leader dashboard: department-scoped KPIs and action queues.
 *
 * Path: /:club_id/:department_id/dashboard  (roles: ["department_leader"])
 *
 * Access control: P3-04 RouteGuard in AppShell protects this route.
 *   - Anonymous users → redirected to /login
   *   - Admins → 403 (route.roles = ["department_leader"])
 *   - Leaders accessing another club/department → 403 (evaluateAccess)
 * Department isolation: fetchDashboardData filters events/tasks by department_id.
 * Data comes from fetchDashboardData() through the P3-06 integration boundary.
 * Because no backend exists yet, the dashboard shows loading → error states.
 * No mock figures are presented as real data.
 */
export default function LeaderDashboard() {
  const { club_id, department_id } = useParams();
  const { language, direction } = useLanguage();
  const translations = dashboardTranslations[language];

  // Temporary development account until real login exists (P1-02 / P1-03).
  const [account] = useState(getDevAccount);

  const [result, setResult] = useState<DashboardResult>({ status: "loading" });

  const now = useMemo(() => new Date(), []);
  const [from, to] = useMemo(() => {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + DEFAULT_RANGE_MONTHS, 0);
    return [start, end];
  }, [now]);

  useEffect(() => {
    if (!club_id || !department_id || account.role !== "department_leader") {
      setResult({ status: "error", error: translations.errorNoAccess });
      return;
    }

    let cancelled = false;
    setResult({ status: "loading" });

    fetchDashboardData({
      clubId: club_id,
      departmentId: department_id,
      role: account.role,
      from,
      to,
    })
      .then((res) => {
        if (!cancelled) setResult(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ status: "error", error: err instanceof Error ? err.message : translations.errorLoading });
      });

    return () => {
      cancelled = true;
    };
  }, [club_id, department_id, account.role, from, to, translations]);

  const kpis = useMemo(() => {
    if (result.status !== "ok") return [];
    return computeKpis(result.data);
  }, [result]);

  const queues = useMemo(() => {
    if (result.status !== "ok") return [];
    return buildLeaderQueues(result.data, now);
  }, [result, now]);

  const handleRetry = useCallback(() => {
    setResult({ status: "loading" });
  }, []);

  return (
    <section className="dashboard" dir={direction}>
      <header className="dashboard__header">
        <h1 className="dashboard__title">{translations.leaderTitle}</h1>
        <p className="dashboard__subtitle">{translations.title}</p>
      </header>

      {result.status === "error" && (
        <div className="dashboard__error" role="alert">
          <p>{result.error}</p>
          <button type="button" className="dashboard__retry" onClick={handleRetry}>
            {translations.actionViewAll}
          </button>
        </div>
      )}

      {result.status === "ok" && (
        <>
          <div className="dashboard__kpis">
            {kpis.map((card) => (
              <KpiCard key={card.label} label={card.label} value={card.value} />
            ))}
          </div>

          <section className="dashboard__queues">
            <h2 className="dashboard__section-title">{translations.queueMyTasks}</h2>
            <div className="dashboard__queue-grid">
              {queues.map((queue) => (
                <article key={queue.id} className="dashboard__queue-card">
                  <div className="dashboard__queue-card__body">
                    <h3 className="dashboard__queue-card__title">{queue.title}</h3>
                    <p className="dashboard__queue-card__subtitle">{queue.subtitle}</p>
                  </div>
                  <Link to={queue.href} className="dashboard__queue-card__action">
                    {queue.action}
                    <span aria-hidden="true"> →</span>
                  </Link>
                </article>
              ))}
              {queues.length === 0 && (
                <p className="dashboard__queue-empty">{translations.emptyPendingTasks}</p>
              )}
            </div>
          </section>
        </>
      )}

      {result.status === "loading" && (
        <div className="dashboard__loading" role="status">
          <p>{translations.errorLoading}</p>
        </div>
      )}
    </section>
  );
}
