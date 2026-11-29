CREATE TYPE account_role AS ENUM (
    'admin',
    'department_leader'
);

CREATE TYPE club_position AS ENUM (
    'president',
    'vice_president',
    'general_secretary',
    'department_leader',
    'co_manager'
);

CREATE TYPE event_status AS ENUM (
    'suggested',
    'approved',
    'rejected',
    'in_progress',
    'finished',
    'cancelled'
);

CREATE TYPE task_status AS ENUM (
    'not_started',
    'in_progress',
    'done'
);

CREATE TYPE income_source AS ENUM (
    'university_funding',
    'sponsorship',
    'event_revenue',
    'donation',
    'other'
);