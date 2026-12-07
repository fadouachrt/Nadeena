DO $$
DECLARE
    club_summary RECORD;
    media_summary RECORD;
BEGIN
    SELECT *
    INTO club_summary
    FROM public.finance_summary(
        '10000000-0000-4000-8000-000000000001',
        NULL
    );

    IF club_summary.allocated_funding IS DISTINCT FROM 36000::NUMERIC
       OR club_summary.event_budget IS DISTINCT FROM 7500::NUMERIC
       OR club_summary.income IS DISTINCT FROM 35750::NUMERIC
       OR club_summary.spent IS DISTINCT FROM 2290::NUMERIC
       OR club_summary.profit IS DISTINCT FROM 33460::NUMERIC THEN
        RAISE EXCEPTION 'Unexpected club finance summary: %', club_summary;
    END IF;

    SELECT *
    INTO media_summary
    FROM public.finance_summary(
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000002'
    );

    IF media_summary.allocated_funding IS NOT NULL
       OR media_summary.event_budget IS DISTINCT FROM 1800::NUMERIC
       OR media_summary.income IS DISTINCT FROM 1250::NUMERIC
       OR media_summary.spent IS DISTINCT FROM 950::NUMERIC
       OR media_summary.profit IS DISTINCT FROM 300::NUMERIC THEN
        RAISE EXCEPTION 'Unexpected department finance summary: %', media_summary;
    END IF;
END;
$$;
