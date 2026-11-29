
CREATE TABLE club_invites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    department_id UUID,

    created_by_account_id UUID,

    target_role account_role NOT NULL,
    target_position club_position NOT NULL,

    invite_code VARCHAR(32) UNIQUE NOT NULL,
    invite_token VARCHAR(128) UNIQUE NOT NULL,

    expires_at TIMESTAMPTZ NOT NULL,

    used_by_account_id UUID,
    used_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_invite_role_position CHECK (
        (
            target_role = 'admin'
            AND target_position IN (
                'president',
                'vice_president',
                'general_secretary'
            )
            AND department_id IS NULL
        )
        OR
        (
            target_role = 'department_leader'
            AND target_position IN (
                'department_leader',
                'co_manager'
            )
            AND department_id IS NOT NULL
        )
    ),

    CONSTRAINT chk_invite_usage_consistency CHECK (
        used_by_account_id IS NULL OR used_at IS NOT NULL
    ),
    
    CONSTRAINT fk_invite_department
        FOREIGN KEY (department_id, club_id)
        REFERENCES departments(id, club_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_invite_creator
        FOREIGN KEY (created_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (created_by_account_id),

    CONSTRAINT fk_invite_used_by
        FOREIGN KEY (used_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (used_by_account_id)
);
