# Changelog

## 2026-12-12
- Fixed password-recovery links: the auth client now uses Supabase implicit flow, so the email redirects with `#access_token=...` instead of a PKCE `?code=` the browser cannot exchange.
- Connected the password-recovery screen to `POST /auth/forgot-password` with email validation, loading state, resend countdown, and `422`/`429`/network handling.
- Added the public `/reset-password` screen: it reads the Supabase recovery token from the link, validates the new password, calls `POST /auth/reset-password`, and shows success/invalid-link states.
- Added shared client password rules (`passwordRules.ts`) used by registration and reset.
- Registration now signs the new Admin in automatically (through `POST /auth/login`) and opens their dashboard instead of redirecting to `/login`.
- Updated auth screens and backend docs for the connected recovery flow and auto-login.

## 2026-12-11
- Added backend password recovery: `POST /auth/forgot-password` emails a Supabase reset link and `POST /auth/reset-password` applies the new password after token validation.
- Added shared password-strength rules and `FRONTEND_URL` for the reset redirect.
- Added simple and live Supabase tests for the recovery flow.
- Connected the registration screen to `POST /auth/register` with client validation, a success toast, redirect to login, and API error handling.
- Connected the login screen to `POST /auth/login` with validation, session storage, remember-me persistence, dashboard redirect, sign-out, and a basic signed-in/signed-out gate.
- Added an app-level auth provider so the shell and pages can read the real account; token refresh and full role-based route protection remain deferred.

## 2026-12-07 — `d094b69`
- Added login, registration, and password-recovery screens with shared banner, pages, views, and controllers.
- Added `layout: "bare"` support and registered the auth routes.
- Added Tailwind `@theme inline` token utilities and replaced arbitrary CSS-variable classes.
- Documented the auth feature in `docs/auth/screens.md`.
- Added project PDFs and database schema diagrams.
