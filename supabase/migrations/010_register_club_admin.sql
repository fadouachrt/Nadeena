 backend/backend_tests/test_auth.pyCREATE OR REPLACE FUNCTION public.register_club_admin(
    p_user_id UUID,
    p_full_name TEXT,
    p_email TEXT,
    p_club_name TEXT,
    p_club_description TEXT,
    p_position club_position
)
RETURNS TABLE (
    user_id UUID,
    club_id UUID,
    account_id UUID,
    roster_member_id UUID
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_club_id UUID;
    v_account_id UUID;
    v_roster_member_id UUID;
BEGIN
    INSERT INTO clubs (name, description)
    VALUES (p_club_name, p_club_description)
    RETURNING id INTO v_club_id;

    INSERT INTO users (id, full_name)
    VALUES (p_user_id, p_full_name);

    INSERT INTO accounts (user_id, club_id, role, position)
    VALUES (p_user_id, v_club_id, 'admin', p_position)
    RETURNING id INTO v_account_id;

    INSERT INTO roster_members (club_id, department_id, account_id, full_name, email)
    VALUES (v_club_id, NULL, v_account_id, p_full_name, p_email)
    RETURNING id INTO v_roster_member_id;

    RETURN QUERY
    SELECT p_user_id, v_club_id, v_account_id, v_roster_member_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_club_admin(UUID, TEXT, TEXT, TEXT, TEXT, club_position)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_club_admin(UUID, TEXT, TEXT, TEXT, TEXT, club_position)
    TO service_role;
