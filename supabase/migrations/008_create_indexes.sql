
-- 1. ROSTER MEMBERS

CREATE INDEX idx_roster_members_club_department
ON roster_members(club_id, department_id);


-- 2. EVENTS

CREATE INDEX idx_events_club_start_time
ON events(club_id, start_time);

CREATE INDEX idx_events_department_club_status
ON events(department_id, club_id, status);

CREATE INDEX idx_events_suggester
ON events(suggested_by_account_id, club_id);

CREATE INDEX idx_events_reviewer
ON events(reviewed_by_account_id, club_id);


-- 3. EVENT TASKS

CREATE INDEX idx_event_tasks_event
ON event_tasks(event_id, club_id);


-- 4. TASK ASSIGNMENTS

CREATE INDEX idx_task_assignments_member
ON task_assignments(member_id, club_id);

CREATE INDEX idx_task_assignments_task
ON task_assignments(task_id, club_id);


-- 5. CLUB INVITATIONS

CREATE INDEX idx_club_invites_club_expiration
ON club_invites(club_id, expires_at);

CREATE INDEX idx_club_invites_expiration
ON club_invites(expires_at);

CREATE INDEX idx_club_invites_department
ON club_invites(department_id, club_id);

CREATE INDEX idx_club_invites_creator
ON club_invites(created_by_account_id, club_id);

CREATE INDEX idx_club_invites_used_by
ON club_invites(used_by_account_id, club_id);


-- 6. EXPENSES

CREATE INDEX idx_expenses_club_department
ON expenses(club_id, department_id);

CREATE INDEX idx_expenses_department_fk
ON expenses(department_id, club_id);

CREATE INDEX idx_expenses_event
ON expenses(event_id, club_id);

CREATE INDEX idx_expenses_recorder
ON expenses(recorded_by_account_id, club_id);


-- 7. INCOMES

CREATE INDEX idx_incomes_club
ON incomes(club_id);

CREATE INDEX idx_incomes_department
ON incomes(department_id, club_id);

CREATE INDEX idx_incomes_event
ON incomes(event_id, club_id);

CREATE INDEX idx_incomes_recorder
ON incomes(recorded_by_account_id, club_id);


-- 8. FUNDING ALLOCATIONS

CREATE INDEX idx_funding_allocations_club
ON funding_allocations(club_id);

CREATE INDEX idx_funding_allocations_recorder
ON funding_allocations(recorded_by_account_id, club_id);

-- Accounts
CREATE INDEX idx_accounts_club
ON accounts(club_id);

-- Roster members: department foreign key
CREATE INDEX idx_roster_members_department_fk
ON roster_members(department_id, club_id);

-- Event tasks
CREATE INDEX idx_event_tasks_club
ON event_tasks(club_id);

-- Task assignments
CREATE INDEX idx_task_assignments_club
ON task_assignments(club_id);
