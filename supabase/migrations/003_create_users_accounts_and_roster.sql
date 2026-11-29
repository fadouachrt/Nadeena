
-- =====================================================
-- 1. USER PROFILES
-- Authentication credentials are managed by Supabase Auth.
-- =====================================================

CREATE TABLE users (
    id UUID PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    full_name VARCHAR(150) NOT NULL,

    theme VARCHAR(5) NOT NULL DEFAULT 'light'
        CHECK (theme IN ('light', 'dark')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- 2. ACCOUNTS
-- One user can have one account in each club.
-- Only authorized managers have accounts.
-- =====================================================

CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    role account_role NOT NULL,
    position club_position NOT NULL,

    joined_at DATE NOT NULL DEFAULT CURRENT_DATE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_user_club
        UNIQUE (user_id, club_id),

    CONSTRAINT unique_account_club
        UNIQUE (id, club_id),

    CONSTRAINT chk_account_role_position CHECK (
        (
            role = 'admin'
            AND position IN (
                'president',
                'vice_president',
                'general_secretary'
            )
        )
        OR
        (
            role = 'department_leader'
            AND position IN (
                'department_leader',
                'co_manager'
            )
        )
    )
);


-- =====================================================
-- 3. ROSTER MEMBERS
-- Contains everyone registered in the club.
-- Managers are linked to their corresponding accounts.
-- Regular members do not need accounts.
-- =====================================================

CREATE TABLE roster_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    department_id UUID,

    account_id UUID UNIQUE,

    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255),

    age INT CHECK (age >= 0),

    joined_at DATE NOT NULL DEFAULT CURRENT_DATE,

    CONSTRAINT unique_roster_member_club
        UNIQUE (id, club_id),

    CONSTRAINT fk_roster_department
        FOREIGN KEY (department_id, club_id)
        REFERENCES departments(id, club_id)
        ON DELETE SET NULL (department_id),

    CONSTRAINT fk_roster_account
        FOREIGN KEY (account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (account_id)
);


-- =====================================================
-- 4. EFFECTIVE ROLE VIEW
-- Roster members without accounts are regular members.
-- Position is NULL for regular members.
-- =====================================================

CREATE VIEW member_roles AS
SELECT
    r.id AS roster_member_id,
    r.club_id,
    r.department_id,
    r.full_name,

    COALESCE(a.role::TEXT, 'member') AS role,

    a.position::TEXT AS position

FROM roster_members r

LEFT JOIN accounts a
    ON a.id = r.account_id
    AND a.club_id = r.club_id;


-- =====================================================
-- 5. ENSURE EVERY MANAGER HAS A ROSTER RECORD
-- Department Leaders and Co-managers must have a department.
-- Admins may have no department.
-- =====================================================

CREATE FUNCTION assert_managers_have_roster_records()
RETURNS TRIGGER AS $$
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
        FROM accounts a

        LEFT JOIN roster_members r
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
$$ LANGUAGE plpgsql;


-- Check accounts after insertion or modification.
CREATE CONSTRAINT TRIGGER trg_account_roster_integrity
AFTER INSERT OR UPDATE ON accounts

DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW

EXECUTE FUNCTION assert_managers_have_roster_records();


-- Check roster records after insertion, modification or deletion.
CREATE CONSTRAINT TRIGGER trg_roster_manager_integrity
AFTER INSERT OR UPDATE OR DELETE ON roster_members

DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW

EXECUTE FUNCTION assert_managers_have_roster_records();
