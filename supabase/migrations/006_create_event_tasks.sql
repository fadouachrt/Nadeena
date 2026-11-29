
CREATE TABLE event_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL,
    event_id UUID NOT NULL,

    title VARCHAR(200) NOT NULL,
    description TEXT,

    status task_status NOT NULL DEFAULT 'not_started',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_task_id_club
        UNIQUE (id, club_id),

    CONSTRAINT fk_task_event
        FOREIGN KEY (event_id, club_id)
        REFERENCES events(id, club_id)
        ON DELETE CASCADE
);

CREATE TABLE task_assignments (
    task_id UUID NOT NULL,
    member_id UUID NOT NULL,
    club_id UUID NOT NULL,

    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (task_id, member_id),

    CONSTRAINT fk_assignment_task
        FOREIGN KEY (task_id, club_id)
        REFERENCES event_tasks(id, club_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_assignment_member
        FOREIGN KEY (member_id, club_id)
        REFERENCES roster_members(id, club_id)
        ON DELETE RESTRICT
);
