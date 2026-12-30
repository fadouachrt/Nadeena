-- Permanently remove a club member.
--
-- For a plain roster member (no account) this just deletes the roster row.
-- For a manager (has an account), it deletes both the roster row and the
-- account row in the same transaction so the deferred manager/roster
-- integrity trigger passes at commit. The caller (backend, service_role)
-- is responsible for deleting the Supabase Auth user afterwards when a
-- user_id is returned.
--
-- This function does NOT delete the Supabase auth user; that must be done
-- by the backend via the admin API after this transaction commits.
CREATE OR REPLACE FUNCTION public.remove_club_member(
    p_club_id UUID,
    p_member_id UUID
)
RETURNS TABLE (
    roster_member_id UUID,
    account_id UUID,
    user_id UUID,
    "role" account_role,
    full_name VARCHAR(150)
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_member roster_members%ROWTYPE;
    v_account accounts%ROWTYPE;
BEGIN
    SELECT r.*
      INTO v_member
      FROM roster_members r
     WHERE r.id = p_member_id
       AND r.club_id = p_club_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'MEMBER_NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    IF v_member.account_id IS NOT NULL THEN
        SELECT a.*
          INTO v_account
          FROM accounts a
         WHERE a.id = v_member.account_id
           AND a.club_id = p_club_id
         FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'ACCOUNT_NOT_FOUND' USING ERRCODE = 'P0001';
        END IF;

        -- Delete both rows in the same transaction. The manager/roster
        -- integrity trigger is deferrable initially deferred, so the
        -- intermediate state is never checked; only the final state at
        -- commit matters (and both rows are gone).
        DELETE FROM roster_members r
         WHERE r.id = v_member.id
           AND r.club_id = p_club_id;

        DELETE FROM accounts a
         WHERE a.id = v_account.id
           AND a.club_id = p_club_id;

        RETURN QUERY
        SELECT
            v_member.id,
            v_account.id,
            v_account.user_id,
            v_account.role,
            v_member.full_name;
        RETURN;
    END IF;

    DELETE FROM roster_members r
     WHERE r.id = v_member.id
       AND r.club_id = p_club_id;

    RETURN QUERY
    SELECT
        v_member.id,
        NULL::UUID,
        NULL::UUID,
        NULL::account_role,
        v_member.full_name;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_club_member(UUID, UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_club_member(UUID, UUID)
    TO service_role;
