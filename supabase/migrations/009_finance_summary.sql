CREATE OR REPLACE FUNCTION public.finance_summary(
    p_club_id UUID,
    p_department_id UUID DEFAULT NULL
)
RETURNS TABLE (
    allocated_funding NUMERIC,
    event_budget NUMERIC,
    income NUMERIC,
    spent NUMERIC,
    profit NUMERIC
)
LANGUAGE SQL
STABLE
SET search_path = public, pg_temp
AS $$
    WITH totals AS (
        SELECT
            CASE
                WHEN p_department_id IS NULL THEN (
                    SELECT COALESCE(SUM(f.amount), 0)
                    FROM funding_allocations f
                    WHERE f.club_id = p_club_id
                )
                ELSE NULL
            END AS allocated_funding,
            (
                SELECT COALESCE(SUM(e.requested_budget), 0)
                FROM events e
                WHERE e.club_id = p_club_id
                  AND e.status IN ('approved', 'in_progress', 'finished')
                  AND (p_department_id IS NULL OR e.department_id = p_department_id)
            ) AS event_budget,
            (
                SELECT COALESCE(SUM(i.amount), 0)
                FROM incomes i
                WHERE i.club_id = p_club_id
                  AND (p_department_id IS NULL OR i.department_id = p_department_id)
            ) AS income,
            (
                SELECT COALESCE(SUM(x.amount), 0)
                FROM expenses x
                WHERE x.club_id = p_club_id
                  AND (p_department_id IS NULL OR x.department_id = p_department_id)
            ) AS spent
    )
    SELECT
        totals.allocated_funding,
        totals.event_budget,
        totals.income,
        totals.spent,
        totals.income - totals.spent AS profit
    FROM totals;
$$;

REVOKE ALL ON FUNCTION public.finance_summary(UUID, UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finance_summary(UUID, UUID) TO service_role;
