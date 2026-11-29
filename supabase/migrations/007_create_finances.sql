
-- 1. FUNDING ALLOCATIONS
-- Club-wide money allocated or promised to the club.

CREATE TABLE funding_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    recorded_by_account_id UUID,

    title VARCHAR(200) NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),

    allocated_at DATE NOT NULL DEFAULT CURRENT_DATE,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_allocation_recorder
        FOREIGN KEY (recorded_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (recorded_by_account_id)
);


-- 2. INCOMES
-- Money actually received by the club.

CREATE TABLE incomes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    department_id UUID,
    event_id UUID,

    recorded_by_account_id UUID,

    source income_source NOT NULL,

    title VARCHAR(200) NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),

    received_at DATE NOT NULL DEFAULT CURRENT_DATE,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_income_department
        FOREIGN KEY (department_id, club_id)
        REFERENCES departments(id, club_id)
        ON DELETE SET NULL (department_id),

    CONSTRAINT fk_income_event
        FOREIGN KEY (event_id, club_id)
        REFERENCES events(id, club_id)
        ON DELETE SET NULL (event_id),

    CONSTRAINT fk_income_recorder
        FOREIGN KEY (recorded_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (recorded_by_account_id)
);


-- 3. EXPENSES
-- Money actually spent by the club.

CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    club_id UUID NOT NULL
        REFERENCES clubs(id) ON DELETE CASCADE,

    department_id UUID NOT NULL,
    event_id UUID,

    recorded_by_account_id UUID,

    title VARCHAR(200) NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),

    incurred_at DATE NOT NULL DEFAULT CURRENT_DATE,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_expense_department
        FOREIGN KEY (department_id, club_id)
        REFERENCES departments(id, club_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_expense_event
        FOREIGN KEY (event_id, club_id)
        REFERENCES events(id, club_id)
        ON DELETE SET NULL (event_id),

    CONSTRAINT fk_expense_recorder
        FOREIGN KEY (recorded_by_account_id, club_id)
        REFERENCES accounts(id, club_id)
        ON DELETE SET NULL (recorded_by_account_id)
);
