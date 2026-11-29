
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    department_id UUID,

    suggested_by_account_id UUID,
    reviewed_by_account_id UUID,

    title VARCHAR(200) NOT NULL,
    description TEXT,

    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,

    status event_status NOT NULL DEFAULT 'suggested',

    requested_budget NUMERIC(12,2) NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_event_time
        CHECK (end_time > start_time),

    CONSTRAINT chk_event_budget
        CHECK (requested_budget >= 0),

    CONSTRAINT unique_event_id_club
        UNIQUE (id, club_id),

    CONSTRAINT fk_event_department
        FOREIGN KEY (department_id, club_id)
        REFERENCES departments(id, club_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_event_suggester
        FOREIGN KEY (suggested_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (suggested_by_account_id),

    CONSTRAINT fk_event_reviewer
        FOREIGN KEY (reviewed_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (reviewed_by_account_id)
);
