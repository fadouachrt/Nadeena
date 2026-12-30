-- Redeem a single-use club invite.
--
-- The caller (backend, service role) has already proven who the user is:
-- either a brand-new Supabase Auth user was just created, or an existing
-- auth user re-entered their password. This function therefore only deals
-- with public-schema rows, in one transaction:
--
-- 1. Lock the invite row and re-check it (the pre-check in the backend is
--    not authoritative under concurrency), so two redeem attempts with the
--    same link cannot both succeed.
-- 2. Enforce one club per user: any existing account for this user fails.
-- 3. Create the `users` profile if absent (an existing profile keeps its
--    stored full_name).
-- 4. Create the `accounts` + linked `roster_members` rows using the
--    invite's target role/position/department — never caller-supplied
--    values. Both inserts happen together, which satisfies the deferred
--    roster-integrity trigger from migration 003.
-- 5. Mark the invite used by the new account. Because this UPDATE is in
--    the same transaction, a failed redeem never consumes the invite.

-- Fix for invite cleanup paths: assert_managers_have_roster_records()
-- (migration 003) reads unqualified `accounts`/`roster_members`. When
-- Supabase Auth deletes a user, the cascade into public tables fires this
-- deferred trigger on a connection whose search_path does not include
-- public, so deleting any manager's auth user failed with
-- `relation "accounts" does not exist`. Pin the search_path and qualify
-- the table names; the logic is otherwise unchanged. SECURITY DEFINER
-- (with the pinned search_path above) is needed because the auth role
-- has no SELECT grant on the public tables this check reads.

CREATE OR REPLACE FUNCTION public.assert_managers_have_roster_records()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_club_id UUID;
BEGIN

    IF TG_TABLE_NAME = 'accounts' THEN
        IF TG_OP = 'DELETE' THEN
            v_club_id := OLD.club_id;
        ELSE
            v_club_id := NEW.club_id;
        END IF;

    ELSE
        IF TG_OP = 'DELETE' THEN
            v_club_id := OLD.club_id;
        ELSE
            v_club_id := NEW.club_id;
        END IF;
    END IF;


    IF EXISTS (
        SELECT 1
        FROM public.accounts a

        LEFT JOIN public.roster_members r
            ON r.account_id = a.id
            AND r.club_id = a.club_id

        WHERE a.club_id = v_club_id

          AND (
              r.id IS NULL

              OR (
                  a.role = 'department_leader'
                  AND r.department_id IS NULL
              )
          )
    ) THEN

        RAISE EXCEPTION
            'Every manager must have a linked roster record, and department managers must have a department';

    END IF;

    RETURN NULL;

END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_club_invite(
    p_invite_token_hash TEXT,
    p_user_id UUID,
    p_email TEXT,
    p_full_name TEXT
)
RETURNS TABLE (
    user_id UUID,
    club_id UUID,
    account_id UUID,
    roster_member_id UUID,
    -- Quoted: ROLE/POSITION are keywords but must keep these output names.
    "role" account_role,
    "position" club_position,
    full_name TEXT
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_invite club_invites%ROWTYPE;
    v_full_name TEXT;
    v_account_id UUID;
    v_roster_member_id UUID;
BEGIN
    -- Serialize concurrent joins for the same user so the one-club check
    -- below cannot race with another invite redeem for a different club.
    PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::TEXT, 0));

    SELECT i.*
      INTO v_invite
      FROM club_invites i
     WHERE i.invite_token = p_invite_token_hash
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'INVITE_NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    IF v_invite.used_at IS NOT NULL THEN
        RAISE EXCEPTION 'INVITE_USED' USING ERRCODE = 'P0001';
    END IF;

    IF v_invite.expires_at <= NOW() THEN
        RAISE EXCEPTION 'INVITE_EXPIRED' USING ERRCODE = 'P0001';
    END IF;

    IF EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = p_user_id) THEN
        RAISE EXCEPTION 'USER_ALREADY_IN_CLUB' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO users (id, full_name)
    VALUES (p_user_id, p_full_name)
    ON CONFLICT (id) DO NOTHING;

    SELECT u.full_name
      INTO v_full_name
      FROM users u
     WHERE u.id = p_user_id;

    INSERT INTO accounts (user_id, club_id, role, position)
    VALUES (p_user_id, v_invite.club_id, v_invite.target_role, v_invite.target_position)
    RETURNING accounts.id INTO v_account_id;

    INSERT INTO roster_members (club_id, department_id, account_id, full_name, email)
    VALUES (
        v_invite.club_id,
        v_invite.department_id,
        v_account_id,
        v_full_name,
        p_email
    )
    RETURNING roster_members.id INTO v_roster_member_id;

    UPDATE club_invites i
       SET used_by_account_id = v_account_id,
           used_at = NOW()
     WHERE i.id = v_invite.id
       AND i.used_by_account_id IS NULL
       AND i.used_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'INVITE_USED' USING ERRCODE = 'P0001';
    END IF;

    RETURN QUERY
    SELECT
        p_user_id,
        v_invite.club_id,
        v_account_id,
        v_roster_member_id,
        v_invite.target_role,
        v_invite.target_position,
        v_full_name;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_club_invite(TEXT, UUID, TEXT, TEXT)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_club_invite(TEXT, UUID, TEXT, TEXT)
    TO service_role;
