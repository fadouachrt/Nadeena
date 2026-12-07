BEGIN;

-- Demo club
INSERT INTO clubs (id, name, description, created_at)
VALUES (
    '10000000-0000-4000-8000-000000000001',
    'Nadeena Student Club',
    'A demo university club for coordinating events, media, sponsorship, and logistics.',
    '2026-09-01 09:00:00+01'
)
ON CONFLICT (id) DO UPDATE
SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    created_at = EXCLUDED.created_at;

-- Departments
INSERT INTO departments (id, club_id, name, description, calendar_color, created_at)
VALUES
    (
        '20000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000000001',
        'Events',
        'Plans, organizes, and hosts club activities.',
        '#F97316',
        '2026-09-01 09:10:00+01'
    ),
    (
        '20000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000001',
        'Media',
        'Handles photography, design, social media, and coverage.',
        '#8B5CF6',
        '2026-09-01 09:10:00+01'
    ),
    (
        '20000000-0000-4000-8000-000000000003',
        '10000000-0000-4000-8000-000000000001',
        'Sponsorship',
        'Builds partner relationships and manages fundraising.',
        '#10B981',
        '2026-09-01 09:10:00+01'
    ),
    (
        '20000000-0000-4000-8000-000000000004',
        '10000000-0000-4000-8000-000000000001',
        'Logistics',
        'Coordinates venues, equipment, supplies, and volunteers.',
        '#3B82F6',
        '2026-09-01 09:10:00+01'
    )
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    calendar_color = EXCLUDED.calendar_color,
    created_at = EXCLUDED.created_at;

-- Regular roster members (no auth users or accounts)
INSERT INTO roster_members (
    id,
    club_id,
    department_id,
    account_id,
    full_name,
    email,
    age,
    joined_at
)
VALUES
    ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', NULL, 'Sara Benali', 'sara.benali@example.com', 21, '2026-09-03'),
    ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', NULL, 'Youssef Amrani', 'youssef.amrani@example.com', 22, '2026-09-05'),
    ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', NULL, 'Lina Haddad', 'lina.haddad@example.com', 20, '2026-09-08'),
    ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', NULL, 'Adam El Idrissi', 'adam.elidrissi@example.com', 23, '2026-09-03'),
    ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', NULL, 'Nour Mansouri', 'nour.mansouri@example.com', 21, '2026-09-06'),
    ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', NULL, 'Mehdi Tazi', 'mehdi.tazi@example.com', 22, '2026-09-10'),
    ('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', NULL, 'Ines Rahmani', 'ines.rahmani@example.com', 20, '2026-09-04'),
    ('30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', NULL, 'Omar Fassi', 'omar.fassi@example.com', 24, '2026-09-07'),
    ('30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', NULL, 'Aya Saidi', 'aya.saidi@example.com', 21, '2026-09-12'),
    ('30000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', NULL, 'Rayan Kettani', 'rayan.kettani@example.com', 22, '2026-09-04'),
    ('30000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', NULL, 'Imane Chraibi', 'imane.chraibi@example.com', 23, '2026-09-09'),
    ('30000000-0000-4000-8000-00000000000c', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', NULL, 'Hamza Ziani', 'hamza.ziani@example.com', 20, '2026-09-14')
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    department_id = EXCLUDED.department_id,
    account_id = EXCLUDED.account_id,
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    age = EXCLUDED.age,
    joined_at = EXCLUDED.joined_at;

-- Events
INSERT INTO events (
    id,
    club_id,
    department_id,
    suggested_by_account_id,
    reviewed_by_account_id,
    title,
    description,
    start_time,
    end_time,
    status,
    requested_budget,
    created_at
)
VALUES
    (
        '40000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        NULL,
        NULL,
        'Club Welcome Day',
        'An orientation event for new university students to meet club members.',
        '2026-12-12 10:00:00+01',
        '2026-12-12 15:00:00+01',
        'approved',
        3500.00,
        '2026-11-08 14:30:00+01'
    ),
    (
        '40000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        NULL,
        NULL,
        'Community Impact Workshop',
        'A practical workshop for planning and leading a local community project.',
        '2026-12-18 09:30:00+01',
        '2026-12-18 13:30:00+01',
        'in_progress',
        2200.00,
        '2026-11-12 11:15:00+01'
    ),
    (
        '40000000-0000-4000-8000-000000000003',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000002',
        NULL,
        NULL,
        'Creative Media Showcase',
        'An exhibition of club photography, design, and short-film work.',
        '2026-11-21 14:00:00+01',
        '2026-11-21 18:00:00+01',
        'finished',
        1800.00,
        '2026-10-20 16:45:00+01'
    ),
    (
        '40000000-0000-4000-8000-000000000004',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000003',
        NULL,
        NULL,
        'Winter Fundraising Gala',
        'A proposed partner-focused fundraising evening for the spring program.',
        '2027-01-28 18:00:00+01',
        '2027-01-28 22:00:00+01',
        'suggested',
        5000.00,
        '2026-12-01 10:20:00+01'
    ),
    (
        '40000000-0000-4000-8000-000000000005',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000004',
        NULL,
        NULL,
        'Campus Sustainability Day',
        'Cancelled group cleanup and recycling event due to venue availability.',
        '2026-10-24 09:00:00+01',
        '2026-10-24 12:00:00+01',
        'cancelled',
        900.00,
        '2026-09-25 13:00:00+01'
    )
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    department_id = EXCLUDED.department_id,
    suggested_by_account_id = EXCLUDED.suggested_by_account_id,
    reviewed_by_account_id = EXCLUDED.reviewed_by_account_id,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    start_time = EXCLUDED.start_time,
    end_time = EXCLUDED.end_time,
    status = EXCLUDED.status,
    requested_budget = EXCLUDED.requested_budget,
    created_at = EXCLUDED.created_at;

-- Event tasks
INSERT INTO event_tasks (id, club_id, event_id, title, description, status, created_at)
VALUES
    ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Confirm venue layout', 'Arrange the welcome-day rooms and seating plan.', 'done', '2026-11-10 09:00:00+01'),
    ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Prepare welcome materials', 'Print schedules and prepare club information packs.', 'in_progress', '2026-11-12 09:30:00+01'),
    ('50000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'Contact workshop facilitators', 'Confirm speakers and send them the workshop agenda.', 'in_progress', '2026-11-15 12:00:00+01'),
    ('50000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'Organize workshop equipment', 'Reserve projectors, tables, and participant kits.', 'not_started', '2026-11-16 10:15:00+01'),
    ('50000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003', 'Export showcase gallery', 'Finalize and export all selected exhibit images.', 'done', '2026-10-25 15:00:00+01'),
    ('50000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003', 'Publish event coverage', 'Upload recap photographs and the short video.', 'done', '2026-11-22 13:30:00+01'),
    ('50000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004', 'Prepare partner prospect list', 'Compile prospective sponsors and assign outreach owners.', 'not_started', '2026-12-02 09:45:00+01'),
    ('50000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000005', 'Close cancelled venue booking', 'Notify the venue and recover any eligible deposit.', 'done', '2026-10-20 14:20:00+01')
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    event_id = EXCLUDED.event_id,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    status = EXCLUDED.status,
    created_at = EXCLUDED.created_at;

-- Task assignments
INSERT INTO task_assignments (task_id, member_id, club_id, assigned_at)
VALUES
    ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '2026-11-10 09:15:00+01'),
    ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000001', '2026-11-10 09:20:00+01'),
    ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '2026-11-12 10:00:00+01'),
    ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '2026-11-12 10:05:00+01'),
    ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '2026-11-15 12:15:00+01'),
    ('50000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', '2026-11-16 10:30:00+01'),
    ('50000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '2026-10-25 15:15:00+01'),
    ('50000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '2026-11-22 13:45:00+01'),
    ('50000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', '2026-12-02 10:00:00+01'),
    ('50000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-00000000000c', '10000000-0000-4000-8000-000000000001', '2026-10-20 14:35:00+01')
ON CONFLICT (task_id, member_id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    assigned_at = EXCLUDED.assigned_at;

-- Funding allocations
INSERT INTO funding_allocations (
    id,
    club_id,
    recorded_by_account_id,
    title,
    amount,
    allocated_at,
    notes,
    created_at
)
VALUES
    ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', NULL, 'Annual university funding', 25000.00, '2026-09-01', 'Core funding for the 2026-2027 academic year.', '2026-09-01 12:00:00+01'),
    ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', NULL, 'Media partner sponsorship', 8000.00, '2026-10-05', 'Promotional support allocated for club events.', '2026-10-05 11:30:00+01'),
    ('60000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', NULL, 'Alumni donation pledge', 3000.00, '2026-11-03', 'Pledge to support student-led community projects.', '2026-11-03 15:10:00+01')
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    recorded_by_account_id = EXCLUDED.recorded_by_account_id,
    title = EXCLUDED.title,
    amount = EXCLUDED.amount,
    allocated_at = EXCLUDED.allocated_at,
    notes = EXCLUDED.notes,
    created_at = EXCLUDED.created_at;

-- Incomes
INSERT INTO incomes (
    id,
    club_id,
    department_id,
    event_id,
    recorded_by_account_id,
    source,
    title,
    amount,
    received_at,
    notes,
    created_at
)
VALUES
    ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', NULL, NULL, NULL, 'university_funding', 'University term grant', 25000.00, '2026-09-10', 'Term grant received by the club treasury.', '2026-09-10 10:00:00+01'),
    ('70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', NULL, NULL, 'sponsorship', 'Atlas Media sponsorship payment', 8000.00, '2026-10-12', 'Sponsorship for academic-year activities.', '2026-10-12 13:20:00+01'),
    ('70000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', NULL, 'event_revenue', 'Media showcase ticket sales', 1250.00, '2026-11-21', 'Ticket and exhibition pass revenue.', '2026-11-21 18:30:00+01'),
    ('70000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', NULL, NULL, NULL, 'donation', 'Alumni community donation', 1500.00, '2026-11-15', 'Restricted donation for community projects.', '2026-11-15 16:00:00+01')
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    department_id = EXCLUDED.department_id,
    event_id = EXCLUDED.event_id,
    recorded_by_account_id = EXCLUDED.recorded_by_account_id,
    source = EXCLUDED.source,
    title = EXCLUDED.title,
    amount = EXCLUDED.amount,
    received_at = EXCLUDED.received_at,
    notes = EXCLUDED.notes,
    created_at = EXCLUDED.created_at;

-- Expenses
INSERT INTO expenses (
    id,
    club_id,
    department_id,
    event_id,
    recorded_by_account_id,
    title,
    amount,
    incurred_at,
    notes,
    created_at
)
VALUES
    ('80000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', NULL, 'Welcome day venue deposit', 600.00, '2026-11-09', 'Deposit for the orientation venue.', '2026-11-09 10:30:00+01'),
    ('80000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', NULL, 'Workshop printing and stationery', 320.00, '2026-11-18', 'Printed handouts and participant stationery.', '2026-11-18 12:15:00+01'),
    ('80000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', NULL, 'Photography and lighting rental', 950.00, '2026-11-19', 'Camera, lighting, and backdrop rental.', '2026-11-19 14:40:00+01'),
    ('80000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', NULL, NULL, 'Sponsor meeting materials', 240.00, '2026-10-30', 'Presentation folders and printed partner briefs.', '2026-10-30 09:50:00+01'),
    ('80000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000005', NULL, 'Cleanup equipment delivery', 180.00, '2026-10-22', 'Cancelled-event delivery fee retained by supplier.', '2026-10-22 08:20:00+01')
ON CONFLICT (id) DO UPDATE
SET
    club_id = EXCLUDED.club_id,
    department_id = EXCLUDED.department_id,
    event_id = EXCLUDED.event_id,
    recorded_by_account_id = EXCLUDED.recorded_by_account_id,
    title = EXCLUDED.title,
    amount = EXCLUDED.amount,
    incurred_at = EXCLUDED.incurred_at,
    notes = EXCLUDED.notes,
    created_at = EXCLUDED.created_at;

COMMIT;