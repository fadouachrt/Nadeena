# Changelog

## 2026-12-11
- Added backend password recovery: `POST /auth/forgot-password` emails a Supabase reset link and `POST /auth/reset-password` applies the new password after token validation.
- Added shared password-strength rules and `FRONTEND_URL` for the reset redirect.
- Added simple and live Supabase tests for the recovery flow.
- Connected the registration screen to `POST /auth/register` with client validation, a success toast, redirect to login, and API error handling.

## 2026-12-07 — `d094b69`
- Added login, registration, and password-recovery screens with shared banner, pages, views, and controllers.
- Added `layout: "bare"` support and registered the auth routes.
- Added Tailwind `@theme inline` token utilities and replaced arbitrary CSS-variable classes.
- Documented the auth feature in `docs/auth/screens.md`.
- Added project PDFs and database schema diagrams.
