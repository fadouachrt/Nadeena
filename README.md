# Nadeena — Club Management Platform

Nadeena is a multi-club management platform designed exclusively for university club management teams. It allows club administrators to manage the entire organization and department leaders to manage their respective departments. Regular club members are maintained in the system's roster but do not have login accounts or direct access to the platform.

## Project Overview

The platform provides tools to manage club members, departments, events, tasks, and finances through role-based access.

## Main Features

- User authentication and role-based access
- Club and department management
- Member management
- Event creation, approval, and tracking
- Event task management
- Income and expense tracking
- Role-specific dashboards

## User Roles

- **Admin:** Manages the club and has club-wide access.
- **Department Leader:** Manages their department within the permissions assigned to their role.

## Project Status

Under development — Sprint 1.

## Team

Student project developed as part of the Software Engineering course at ENSIA.

## Technologies

React, FastApi, Supabase.

## Project Management

- **Development Board:** [Nadeena Jira Board](https://ensia-team-gmxu4wnc.atlassian.net/jira/software/projects/KAN/boards/2?filter=&groupBy=team)

## Development setup

- [Backend, database, tests, and staging setup](docs/backend-setup.md)
- Backend dependencies: `backend/requirements.txt` and `backend/requirements-dev.txt`
- Clean local Supabase initialization: `supabase start` followed by `supabase db reset`
