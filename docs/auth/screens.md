# Authentication screens (`features/auth`)

The `frontend/src/features/auth` feature contains the public authentication
screens: **Sign in**, **Create account**, and **Password recovery**. The pages
follow the designs in `docs/auth/Desktop · *.png` / `.pdf`.

Registration, login, and password recovery are connected to the backend. The
Create account screen validates the form, calls `POST /auth/register`, then signs
the new Admin in automatically through `POST /auth/login` and opens the role
dashboard. The Sign in screen validates the form, calls `POST /auth/login`,
stores the returned session, and opens the dashboard for the account's role.
Password recovery calls `POST /auth/forgot-password` to email a Supabase reset
link; the emailed link opens the new `/reset-password` screen, which calls
`POST /auth/reset-password` to set the new password.

- [Quick start](#quick-start)
- [At a glance](#at-a-glance)
- [Folder map](#folder-map)
- [How the screens are mounted](#how-the-screens-are-mounted)
- [Architecture: Page → Controller → View](#architecture-page--controller--view)
- [The shared banner](#the-shared-banner)
- [Screen reference](#screen-reference)
  - [Sign in (`/login`)](#sign-in-login)
  - [Create account (`/register`)](#create-account-register)
  - [Password recovery (`/forgot-password`)](#password-recovery-forgot-password)
  - [Reset password (`/reset-password`)](#reset-password-reset-password)
- [Navigation map](#navigation-map)
- [Controller contracts](#controller-contracts)
- [Styling and theme](#styling-and-theme)
- [Accessibility](#accessibility)
- [State and lifecycle](#state-and-lifecycle)
- [Account context types](#account-context-types)
- [Adding or changing a screen](#adding-or-changing-a-screen)
- [Connecting real authentication later](#connecting-real-authentication-later)
- [Current limitations](#current-limitations)
- [Verifying the feature](#verifying-the-feature)

## Quick start

```bash
cd frontend
npm run dev
```

Then open:

| Screen            | URL                                     |
| ----------------- | --------------------------------------- |
| Sign in           | <http://localhost:5173/login>           |
| Create account    | <http://localhost:5173/register>        |
| Password recovery | <http://localhost:5173/forgot-password> |
| Reset password    | <http://localhost:5173/reset-password>  |

Registration needs the backend and local Supabase running. Start the backend
from `backend/` with:

```bash
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The production build also checks TypeScript:

```bash
cd frontend
npm run build
```

There is no test suite for this feature yet. Verification is done with the
build and the manual checks described in
[Verifying the feature](#verifying-the-feature).

## At a glance

| Screen            | Route              | Page container                   | View                             | Controller                                     | Layout |
| ----------------- | ------------------ | -------------------------------- | -------------------------------- | ---------------------------------------------- | ------ |
| Sign in           | `/login`           | `pages/LoginPage.tsx`            | `views/LoginView.tsx`            | `controllers/useLoginController.ts`            | `bare` |
| Create account    | `/register`        | `pages/RegisterPage.tsx`         | `views/RegisterView.tsx`         | `controllers/useRegisterController.ts`         | `bare` |
| Password recovery | `/forgot-password` | `pages/PasswordRecoveryPage.tsx` | `views/PasswordRecoveryView.tsx` | `controllers/usePasswordRecoveryController.ts` | `bare` |
| Reset password    | `/reset-password`  | `pages/ResetPasswordPage.tsx`    | `views/ResetPasswordView.tsx`    | `controllers/useResetPasswordController.ts`    | `bare` |

All four routes are public: they have no `roles` property and they do not appear
in the sidebar. `AppShell` redirects signed-in users away from the auth pages and
sends signed-out users to `/login` when they open an app page.

## Folder map

```text
frontend/src/features/auth/
├── routes.tsx                          route registration for the feature
├── accountContext.ts                   role/account types + P1 stub (not used by these screens yet)
├── AuthProvider.tsx                    session context: restore/save/clear login state
├── api.ts                              HTTP calls and types for the auth backend
├── passwordRules.ts                    shared password-strength validation
├── components/
│   ├── AuthBanner.tsx                  shared left-side brand panel
│   └── SignOutButton.tsx               top-bar action that clears the session
├── controllers/
│   ├── useLoginController.ts           login validation, API call, session, redirect
│   ├── useRegisterController.ts        registration validation, API call, auto-login, redirect
│   ├── usePasswordRecoveryController.ts
│   │                                   reset-email request + sent state + resend countdown
│   └── useResetPasswordController.ts   recovery-token parsing + new-password request
├── pages/
│   ├── LoginPage.tsx                   connects login controller to LoginView
│   ├── RegisterPage.tsx                connects registration controller to RegisterView
│   ├── PasswordRecoveryPage.tsx        connects recovery controller to PasswordRecoveryView
│   └── ResetPasswordPage.tsx           connects reset controller to ResetPasswordView
└── views/
    ├── LoginView.tsx                   login UI + form value types
    ├── RegisterView.tsx                registration UI + form value types
    ├── PasswordRecoveryView.tsx        recovery UI + form value types
    └── ResetPasswordView.tsx           new-password UI + form value types
```

There is no `index.ts` barrel in this feature. Imports are direct and explicit.

## How the screens are mounted

The app shell discovers feature routes automatically. There is **no central
route list to edit**.

1. `features/auth/routes.tsx` exports `defineRoutes([...])`.
2. `app/routes/collectRoutes.ts` finds every
   `src/features/*/routes.{ts,tsx}` file with `import.meta.glob` at build time.
3. `app/AppShell.tsx` passes the collected routes to `RouterProvider`.
4. `RouterProvider` reads `window.location.pathname` and asks `findRoute` for a
   match.
5. `AppShell` checks `route.layout`:
   - `"app"` (default) renders the page inside `AppLayout` (sidebar + top bar).
   - `"bare"` renders the page full-screen without the sidebar and top bar.

The auth routes use `layout: "bare"`:

```tsx
export default defineRoutes([
  {
    id: "login",
    path: "/login",
    title: "Sign in",
    layout: "bare",
    component: lazy(() => import("./pages/LoginPage")),
  },
  // ...
]);
```

Important details:

- `bare` pages still live **inside** `RouterProvider`, so `useNavigate`,
  `useRouter`, `useParams` and the app router keep working.
- `AppShell` wraps the lazy page in `Suspense`, so the page component is loaded
  on demand.
- The route `title` is route metadata. On a bare page there is no top bar, so
  the title is not displayed by the shell.
- Bare routes have no `nav`, so they never appear in the sidebar.
- The route ids are `login`, `register`, `forgot-password`, and
  `reset-password`. Route ids must be unique across the whole app.

Flow for a direct visit to `/login`:

```text
browser address /login
        ↓
RouterProvider reads window.location.pathname
        ↓
findRoute matches the "login" FeatureRoute
        ↓
AppShell sees layout === "bare"
        ↓
Suspense lazy-loads pages/LoginPage.tsx
        ↓
LoginPage calls useLoginController()
        ↓
LoginPage renders LoginView with controller state and handlers
```

## Architecture: Page → Controller → View

The feature uses a small container/presentational split.

```text
LoginPage.tsx                 calls the controller hook
     │
     ├── useLoginController() ── owns state + actions
     │
     └── <LoginView
             values={...}
             errors={...}
             onFieldChange={...}
             onSubmit={...}
             ...
         />
```

### Page container

The `*Page.tsx` files are deliberately tiny. They:

- call one controller hook;
- pass its state and handlers to the matching view;
- contain no markup of their own.

Example (`pages/LoginPage.tsx`):

```tsx
export function LoginPage() {
  const controller = useLoginController();

  return (
    <LoginView
      values={controller.values}
      errors={controller.errors}
      isSubmitting={controller.isSubmitting}
      onFieldChange={controller.handleFieldChange}
      onSubmit={controller.handleSubmit}
      onCreateAccount={controller.handleCreateAccount}
      onForgotPassword={controller.handleForgotPassword}
    />
  );
}
```

### Controller

The `use*Controller.ts` hooks own:

- the form values;
- validation errors;
- the submitting flag;
- status/countdown state where needed;
- API calls and navigation.

They are plain React hooks. Changing an API call or a redirect does not require
changing the view.

### View

The `*View.tsx` files are “dumb” presentational components. They:

- render the layout, banner, fields, buttons and links;
- display `values`, `errors`, `formError`, `isSubmitting`, `status`, `secondsLeft`;
- call `onFieldChange`, `onSubmit`, and optional navigation callbacks;
- keep only purely visual local state, such as whether the password is shown.

The view files also define the form value types and field-name unions used by
the controllers:

```tsx
export interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export type LoginField = keyof LoginFormValues;
```

This means a controller imports types **from the view**. The imports are
type-only, so there is no runtime dependency from the controller to the view.

### Data flow

Typing a value:

```text
user edits an input
        ↓
view calls onFieldChange(field, value)
        ↓
controller calls setValues(...)
        ↓
React re-renders the page
        ↓
view receives the new values prop
```

Submitting:

```text
user submits the form
        ↓
view handleSubmit calls event.preventDefault()
        ↓
view calls onSubmit()
        ↓
controller handleSubmit runs
        ↓
registration: validate, call API, auto-login, store session, navigate
login: validate, call API, store session, navigate
recovery: validate, request reset email, show sent state / countdown
reset: read recovery token, validate, call API, show success or invalid state
```

All forms use `noValidate` and call `preventDefault()`. Native HTML validation
is therefore disabled; validation must be implemented in the controllers. The
`required` attributes are still present for semantics and accessibility.

## The shared banner

`components/AuthBanner.tsx` is the left-side brand panel used by all four
screens. It is an `<aside>` that is hidden below the `lg` breakpoint and shown
as a full-height column from `lg` upward.

Default content includes:

- the Nadeena mark and name;
- the eyebrow “Your club. Connected.”;
- the headline “Great clubs start with great connections.”;
- a short description;
- three benefit bullets;
- a “Your club workspace” card with role/account messaging;
- a copyright line using the current year.

The component accepts overrides:

| Prop          | Type                | Default                                       |
| ------------- | ------------------- | --------------------------------------------- |
| `eyebrow`     | `string`            | `"Your club. Connected."`                     |
| `title`       | `string`            | `"Great clubs start with great connections."` |
| `description` | `string`            | product description                           |
| `features`    | `readonly string[]` | three default benefits                        |

The auth pages currently use `<AuthBanner />` with no overrides. Keeping one
component ensures login, registration and recovery stay visually consistent.

The banner is decorative in the sense that it repeats brand/product context;
the form remains fully usable on small screens where the banner is hidden. Each
view supplies a small mobile brand mark (`lg:hidden`) so the product is still
identified.

## Screen reference

### Sign in (`/login`)

**Files**

- Route: `routes.tsx` → `id: "login"`
- Container: `pages/LoginPage.tsx`
- View: `views/LoginView.tsx`
- Controller: `controllers/useLoginController.ts`

**Initial values**

```ts
{
  email: "",
  password: "",
  rememberMe: false,
}
```

**Fields**

| Field        | Control                              | Notes                                                          |
| ------------ | ------------------------------------ | -------------------------------------------------------------- |
| `email`      | `Input type="email"`                 | Required, `autoComplete="email"`, hint about the club email.   |
| `password`   | Custom password input inside `Field` | Required, `autoComplete="current-password"`, show/hide toggle. |
| `rememberMe` | Checkbox                             | Checked uses `localStorage`; unchecked uses `sessionStorage`.  |

**Behaviour**

- The password visibility toggle is local view state (`useState`). It is not
  part of the form values.
- The toggle button has an accessible label that changes between “Show
  password” and “Hide password”.
- “Forgot password?” calls `handleForgotPassword`, which navigates to
  `/forgot-password`.
- “Create an account” calls `handleCreateAccount`, which navigates to
  `/register`.
- Submitting validates the email shape, email length, empty password, and
  password length. Invalid forms show inline errors and send no request.
- A valid form calls `loginAccount()` through
  `controllers/useLoginController.ts`.
- `isSubmitting` disables the submit button while the request runs.
- On success, the controller stores the session through `AuthProvider`, shows a
  “Signed in” toast, and navigates to the role dashboard:
  - Admin: `/<club_id>/dashboard`
  - Department Leader: `/<club_id>/<department_id>/dashboard`
  - Leader without a department: `/<club_id>/members`
- `401`, `403`, `409`, and `422` responses show an inline form error. Network and
  other failures show an error toast.
- “Remember me” controls whether the session is stored in `localStorage` or
  `sessionStorage`. The stored session is restored on reload and discarded when
  the access token has expired.
- The top bar shows a “Sign out” button for signed-in users. Signing out clears
  both stores and returns to `/login`.

**Layout**

- Full-screen two-column grid from `lg`.
- Form column is centred, `max-w-xl`.
- Form card uses `rounded-ui-lg`, `border-ui-border`, `bg-ui-surface`,
  `shadow-ui-sm`.
- Includes a note that roles are assigned by the account, not selected at
  sign-in.

**Current limitations**

- Token refresh is not implemented yet. A session ends when the access token
  expires; reloading an expired session signs the user out.
- The access token is not yet attached to the events API calls.
- The app has a basic signed-in/signed-out gate, but role-based route blocking
  remains a later task (P3-04).
- “Contact support” is plain text, not a link.

### Create account (`/register`)

**Files**

- Route: `routes.tsx` → `id: "register"`
- Container: `pages/RegisterPage.tsx`
- View: `views/RegisterView.tsx`
- Controller: `controllers/useRegisterController.ts`

**Initial values**

```ts
{
  clubName: "",
  clubDescription: "",
  position: "president",
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
  acceptedTerms: false,
}
```

The first account is treated as the club Admin, and President is the default
position.

**Position values**

The `AdminPosition` union mirrors the `club_position` database enum used by the
design:

| Value               | Label             |
| ------------------- | ----------------- |
| `president`         | President         |
| `vice_president`    | Vice President    |
| `general_secretary` | General Secretary |

**Form sections**

1. **Club details**
   - `clubName` — required text input.
   - `position` — required native select with the three positions.
   - `clubDescription` — optional textarea (custom control inside `Field`).
2. **Admin account**
   - `fullName` — required text input.
   - `email` — required email input.
   - `password` — required password input.
   - `confirmPassword` — required password input.
   - A password checklist: “8+ characters”, “Uppercase letter”, “Number”,
     “Symbol”. The rules are enforced on submit; there is no live validation
     while typing.
3. **Terms**
   - `acceptedTerms` checkbox.
   - The controller requires it before submitting and shows
     `errors.acceptedTerms` when unchecked.

**Behaviour**

- Submitting validates required fields, max lengths, email shape, password
  rules, password confirmation, and terms acceptance.
- Invalid forms show inline errors and send no request.
- A valid form calls `registerAccount()` through `controllers/useRegisterController.ts`.
- `isSubmitting` disables the submit button while the request runs.
- On success, the controller immediately calls `loginAccount()` with the same
  email and password, stores the returned session through `AuthProvider`, shows
  an “Account created” toast, and opens the role dashboard. The user does not
  have to sign in again.
- If the automatic sign-in fails after the club was created, the account is
  still kept and the user is sent to `/login` with a “Please sign in” message.
- A `409` response sets an inline error on `email`; other request failures show
  an error toast.
- “Sign in” navigates to `/login`.

**Registration API**

- HTTP code lives in `features/auth/api.ts`.
- `registerAccount()` sends the snake_case body to `POST /auth/register`.
- `loginAccount()` then sends the same email/password to `POST /auth/login`
  because the register endpoint does not return session tokens.
- The payload omits `confirmPassword` and `acceptedTerms`.
- FastAPI errors become an `AuthApiError` that keeps the HTTP status for the
  controller.

**Layout**

- Same full-screen grid and `AuthBanner` as login.
- Form column is wider: `max-w-2xl`.
- Two-column field grid from `sm`, with the description spanning both columns.
- Two fieldsets plus a visual divider separate club details from the Admin
  account.

**Current limitations**

- Auto-login adds a second request (`POST /auth/login`) after registration; a
  backend response that includes the session would remove it later.
- Auto-login stores the session for the current tab (the registration screen has
  no “remember me” option).
- “Terms of Service” and “Privacy Policy” are styled text, not real links.
- “Contact support” is plain text, not a link.
- Backend `422` field errors are shown as a toast rather than mapped back to
  individual fields.
- Full role-based route protection is still a later task.

### Password recovery (`/forgot-password`)

**Files**

- Route: `routes.tsx` → `id: "forgot-password"`
- Container: `pages/PasswordRecoveryPage.tsx`
- View: `views/PasswordRecoveryView.tsx`
- Controller: `controllers/usePasswordRecoveryController.ts`

**Two states**

`PasswordRecoveryStatus` is either:

| Status   | What is shown                                            |
| -------- | -------------------------------------------------------- |
| `"form"` | Email field and “Send reset link” button.                |
| `"sent"` | “Check your inbox” confirmation panel with resend logic. |

**Initial values and state**

```ts
values: {
  email: "";
}
errors: {
}
formError: "";
isSubmitting: false;
status: "form";
secondsLeft: 0;
```

**Behaviour**

Submitting the form:

1. If `values.email.trim()` is empty, sets
   `errors.email = "Enter the email linked to your account."` and stays on the
   form.
2. If the email has an invalid shape or is too long, sets an inline email error.
3. Otherwise sets `isSubmitting`, calls `forgotPassword({ email })` from
   `features/auth/api.ts` (`POST /auth/forgot-password`), and waits for the
   backend.
4. On success, sets `secondsLeft` to `48` and switches `status` to `"sent"`.
   The backend always returns the same generic message, so the screen never
   reveals whether the email exists.

Confirmation state:

- Shows the submitted email in the message: “If an account exists for
  `<email>`, a password reset link has been sent.”
- Shows “Resend in 00:48” while the countdown is above zero.
- When the countdown reaches zero, shows the “Resend link” button.
- Resending calls the same endpoint again, then sets `secondsLeft` back to
  `48`. The controller guards against resending while `secondsLeft > 0` or a
  request is running.
- “Back to sign in” navigates to `/login`.

Error handling:

- `422` sets an inline `email` error.
- `429` shows a form-level error (“Too many reset requests…”).
- Network and other failures show an error toast.

Countdown implementation:

- A `useEffect` starts a 1-second interval when `status === "sent"`.
- Each tick decrements `secondsLeft` with a floor of zero.
- The effect clears the interval on cleanup and when `status` changes.
- `formatCountdown` turns `48` into `"00:48"`.

**Layout**

- Same full-screen grid and `AuthBanner` as the other auth screens.
- Form column is `max-w-xl`.
- The sent state uses a success-tone icon, the email, expiry/security notes,
  and the resend control.

**Current limitations**

- The generic success text hides whether the email is registered, by design.
- The “30 minutes” text is Supabase’s link lifetime, not a value set by this
  screen; the 48-second resend delay is client-side only.
- The backend does not store a custom token; it validates the Supabase recovery
  token and updates the password.

### Reset password (`/reset-password`)

**Files**

- Route: `routes.tsx` → `id: "reset-password"`
- Container: `pages/ResetPasswordPage.tsx`
- View: `views/ResetPasswordView.tsx`
- Controller: `controllers/useResetPasswordController.ts`

**How the link arrives**

`POST /auth/forgot-password` asks Supabase to send a recovery email whose
`redirect_to` is `${FRONTEND_URL}/reset-password`. Supabase appends the recovery
token to the redirect as a URL fragment:

```text
http://localhost:5173/reset-password#access_token=...&type=recovery
```

The controller reads `access_token` from `window.location.hash` (with a query
string fallback), keeps it in memory, then removes it from the address bar with a
replace navigation. The token is short-lived and is sent to
`POST /auth/reset-password` in the request body.

**Three states**

`ResetPasswordStatus` is one of:

| Status    | What is shown                                                    |
| --------- | ---------------------------------------------------------------- |
| `"form"`  | New-password and confirmation fields, plus “Update password”.    |
| `"success"` | “Password updated” panel with a “Back to sign in” button.       |
| `"invalid"` | “This link can’t be used” panel with “Request a new link”.      |

If no token is present when the page loads, it starts in the `"invalid"` state.

**Initial values and state**

```ts
values: {
  password: "";
  confirmPassword: "";
}
errors: {
}
formError: "";
isSubmitting: false;
status: "form"; // "invalid" when no recovery token is found
```

**Behaviour**

- Validation reuses the shared `validatePassword` helper from
  `features/auth/passwordRules.ts`: required, 8–72 characters, uppercase letter,
  number, and symbol. The confirmation must match.
- Invalid forms show inline errors and send no request.
- A valid form sets `isSubmitting` and calls `resetPassword({ access_token,
  password })` (`POST /auth/reset-password`).
- Success switches to the `"success"` state and shows a success toast.
- `400` (expired or invalid token) switches to `"invalid"`.
- `422` shows a form-level error; network and other failures show an error toast.
- “Request a new link” navigates to `/forgot-password`; “Back to sign in”
  navigates to `/login`.

**Layout**

- Same full-screen grid and `AuthBanner` as the other auth screens.
- Form column is `max-w-xl`.
- The two password controls have show/hide buttons and the same password
  checklist as registration.
- The success and invalid states reuse the success/danger tone tokens.

**Current limitations**

- There is no automatic sign-in after a reset; the user returns to `/login`.
- If an already signed-in user opens a recovery link, the app shell redirects
  them to their dashboard before the reset form can be used.

## Navigation map

```text
                 “Create an account”
   /login ───────────────────────────────▶ /register
     │  ◀───────────────────────────────┘
     │            “Sign in”

     │ “Forgot password?”
     ▼
 /forgot-password ───── recovery email ─────▶ /reset-password#access_token=...
     │                                              │
     │ “Back to sign in”                            │ success / “Back to sign in”
     └──────────────────────────────────────────────┴──────────▶ /login
```

- Navigation is done with `useNavigate()` from
  `app/router/useRouter`, so it stays inside the SPA.
- The links are `<button>` elements, not `<a>` or `Link`, because they trigger
  actions/navigation from a form page. They are keyboard accessible.
- Successful registration auto-signs the user in and navigates to their
  dashboard. Successful sign-in navigates to the account's dashboard. Successful
  password reset shows the success state and links back to `/login`.

## Controller contracts

Each controller returns a typed object consumed by its page. Common fields:

| Field               | Type                             | Meaning                                                         |
| ------------------- | -------------------------------- | --------------------------------------------------------------- |
| `values`            | screen-specific form values      | Current field values.                                           |
| `errors`            | `Partial<Record<Field, string>>` | Validation messages per field.                                  |
| `formError`         | `string`                         | Server error for the whole form (login, recovery, reset).       |
| `isSubmitting`      | `boolean`                        | Drives the loading button while an API call runs.               |
| `handleFieldChange` | generic function                 | Updates one field and keeps the other values.                   |

Screen-specific additions:

| Controller                      | Extra fields / handlers                                                       |
| ------------------------------- | ----------------------------------------------------------------------------- |
| `useLoginController`            | `formError`, `handleSubmit`, `handleCreateAccount`, `handleForgotPassword`    |
| `useRegisterController`         | `handleSubmit`, `handleSignIn`                                                |
| `usePasswordRecoveryController` | `formError`, `status`, `secondsLeft`, `handleSubmit`, `handleResend`, `handleBackToSignIn` |
| `useResetPasswordController`    | `formError`, `status`, `handleSubmit`, `handleRequestNewLink`, `handleBackToSignIn` |

The generic field-change signature keeps types safe. For example:

```ts
handleFieldChange("rememberMe", true); // valid
handleFieldChange("rememberMe", "yes"); // TypeScript error
```

The views expose optional `errors`, `formError`, and `isSubmitting` props, so a
future controller can add validation and loading without changing the view's
prop contract.

## Styling and theme

Auth screens use two styling layers:

1. **Shared UI kit components** for form controls and buttons:
   - `Input`, `Select`, `Field`, `Button` from `shared/ui`.
   - Their CSS classes (`ui-input`, `ui-select`, `ui-field`, `ui-btn`, ...) live
     in `shared/ui/styles/*.css`.
2. **Tailwind utilities** for layout and page-specific styling.

The Tailwind utilities use theme bindings defined in
`shared/ui/styles/tokens.css`:

```css
@theme inline {
  --color-ui-bg: var(--ui-bg);
  --color-ui-text: var(--ui-text);
  --color-ui-primary: var(--ui-primary);
  /* ... */
}
```

This allows classes such as:

```html
bg-ui-bg text-ui-text border-ui-border text-ui-text-muted bg-ui-surface
bg-ui-surface-2 text-ui-primary bg-ui-primary text-ui-primary-contrast
bg-ui-tone-success-bg text-ui-tone-success-fg rounded-ui-lg shadow-ui-sm
from-ui-primary to-ui-primary-hover
```

`inline` is important: the utility resolves to the runtime CSS variable, so
light/dark theme switching keeps working.

`tokens.css` is imported by `src/index.css` **inside the Tailwind import
graph**, after `@import "tailwindcss"`. That is required for Tailwind to process
`@theme inline` and generate the `*-ui-*` utilities. The component CSS in
`shared/ui/ui.css` uses the same runtime variables.

Layout rules shared by the screens:

- Page root: `grid min-h-screen bg-ui-bg text-ui-text`.
- Two columns from `lg`: `lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]`.
- Banner: hidden below `lg`, flex column from `lg`.
- Form section: centred with `justify-center`, responsive horizontal padding.
- Form card: bordered surface with radius and small shadow.
- Focus rings use `focus-visible:outline-2 focus-visible:outline-offset-2
focus-visible:outline-ui-focus`.
- Auth pages do not hardcode colour values.

When adding a new design token:

1. Add the `--ui-*` variable to both light (`:root`) and dark
   (`:root[data-theme="dark"]`) sections in `tokens.css`.
2. Add the matching `--color-ui-*`, `--radius-ui-*`, or `--shadow-ui-*` entry in
   the `@theme inline` block.
3. Use the generated Tailwind utility in the view.

## Accessibility

The screens follow the shared UI kit's accessibility rules:

- Every form control has a visible label through `Input`, `Select`, or `Field`.
- Hints and errors are wired with `aria-describedby`.
- Invalid fields set `aria-invalid` when an error is present.
- `required` is passed to native controls and shows a `*` in the label.
- Custom controls (password input, description textarea) reuse `fieldIds` so
  their hints/errors are connected correctly.
- Icon-only buttons (password visibility) have an `aria-label`.
- Decorative SVGs and the banner's decorative rings use `aria-hidden`.
- Buttons have explicit `type` values, so none submits a form accidentally.
- The loading-capable `Button` sets `aria-busy` and disables submission while
  loading.
- Keyboard focus is always visible through the theme focus colour.
- The banner is hidden on small screens without removing access to the form.
- The shell moves focus to `#main-content` after navigation; bare pages remain
  inside that focus-management path.
- The password visibility button is `type="button"`, so toggling it does not
  submit the form.

Because the forms use `noValidate`, browser validation bubbles are suppressed.
Controller validation is therefore required to make required fields, email
format, password rules and terms acceptance actually block submission.

## State and lifecycle

- Each page creates its controller state when the page mounts.
- Values, errors, recovery status and countdown are **not** persisted. Leaving
  the page and coming back resets the form.
- Login calls the backend and stores the returned session in `AuthProvider`,
  which restores it on reload and clears it on sign-out. Registration uses the
  same store after its automatic sign-in.
- “Remember me” chooses `localStorage`; otherwise the session uses
  `sessionStorage`. Expired stored sessions are discarded on load. Registration
  auto-login uses the per-tab `sessionStorage`.
- The recovery countdown uses `window.setInterval` inside `useEffect` and clears
  it on cleanup, so StrictMode double-mounting in development does not leave
  duplicate intervals behind.
- Forgot-password, reset-password, login, and registration set `isSubmitting`
  while their API calls run, then either set errors, change status, or navigate.
- The reset-password controller reads the recovery token once, stores it in
  memory for the submit call, and removes it from the visible URL.

## Account context types

`accountContext.ts` defines:

- `Role` — `"admin" | "department_leader"`;
- `AccountContext` — user, account, club, role and department ids;
- `ContextProvider` — an interface with `getContext()`;
- `StubContextProvider` — fake account data for testing.

At the moment these auth screens **do not import this file**. The live session
uses `SessionUser` and `AuthSession` from `app/session.ts`, exposed through
`features/auth/AuthProvider.tsx` and `useAuth()`. `accountContext.ts` remains the
older P1 account model. The app shell gets the real user from `App.tsx`;
`getDevAccount()` remains in `app/session.ts` only for the events pages that
still use their testing identity.

## Adding or changing a screen

To add a new auth screen:

1. **Create the view** in `views/NewView.tsx`.
   - Export the form values interface and field union.
   - Use `<AuthBanner />`, `Input`/`Select`/`Field`, and `Button`.
   - Accept values, errors, `isSubmitting`, and callbacks as props.
   - Keep the view free of API calls and navigation logic.
2. **Create the controller** in `controllers/useNewController.ts`.
   - Define `INITIAL_VALUES`.
   - Add `useState` for values, errors and submitting.
   - Return a typed controller object.
   - Put the API call and navigation here, with `try/finally` around the
     submitting flag.
3. **Create the page container** in `pages/NewPage.tsx`.
   - Call the controller.
   - Pass its state and handlers to the view.
4. **Register the route** in `routes.tsx`:

   ```tsx
   {
     id: "new-auth-screen",
     path: "/new-auth-screen",
     title: "New auth screen",
     layout: "bare",
     component: lazy(() => import("./pages/NewPage")),
   }
   ```

   Do not add `nav` unless the page should appear in the sidebar.

5. **Verify** with `npm run build` and the browser.

To add a field to an existing screen:

1. Add it to the view's form values interface.
2. Add its initial value in the controller.
3. Render the control in the view and call `onFieldChange`.
4. Add validation in the controller and return an error under the same field
   name.
5. Confirm the field is mapped into the API payload or temporary log, whichever
   the controller uses.

## Connecting real authentication later

All public auth screens are connected. The controllers are the integration
point; the views should not need layout changes.

Checklist for a new auth screen or endpoint:

1. Add the request/response types and HTTP function in `features/auth/api.ts`.
2. Set `isSubmitting = true` before the call.
3. On success, navigate to the appropriate page or switch to a confirmation
   state.
4. On failure, set `errors` using the same field names the views already read,
   or add a form-level error if needed. Map known statuses (`401`, `403`, `409`,
   `422`, `429`) and use a toast for network errors.
5. Use `try/finally` so `isSubmitting` is reset even when the request fails.
6. Never log passwords, tokens, or full payloads.

Remaining authentication work:

- **Token refresh:** expired stored sessions are cleared on load; refresh is not
  implemented yet.
- **Route protection:** the app redirects signed-out users away from app pages,
  but client-side routing is not security. The backend must enforce access, and
  the full role-based route guard remains a later task.
- **API authorization:** attach the stored access token to protected API calls
  when those features are wired to the session.
- **Legal links:** replace the terms/privacy text with real links.

## Current limitations

Summary of what is intentionally temporary:

- Login, registration, forgot-password, and reset-password are connected.
- Registration auto-logs in with a second `POST /auth/login` request because the
  register endpoint does not return a session.
- Reset-password does not sign the user in; it returns them to `/login`.
- There is a shared session and basic signed-in/signed-out gate, but no full
  role-based route guard or authorization wiring yet.
- Token refresh is not implemented; expired stored sessions are cleared on load.
- Terms/privacy links and support contact are not real links.
- The events feature still uses its development identity and does not attach the
  access token.
- The password checklist is informational while typing; rules are enforced on
  registration and reset submit.
- `accountContext.ts` is present but not wired into these screens.

## Verifying the feature

Build and type-check:

```bash
cd frontend
npm run build
```

Manual checks:

1. Open `/login`, `/register`, `/forgot-password`, and `/reset-password`
   directly.
2. Confirm the sidebar and top bar are absent on all four pages.
3. Confirm the banner is hidden on narrow screens and visible from `lg`.
4. Use each cross-link:
   - login → register;
   - login → forgot password;
   - register → login;
   - forgot password → login;
   - reset password success/invalid → sign in, and invalid → request new link.
5. Type into each field and confirm values stay in the form.
6. Toggle password visibility on login and on both reset-password fields.
7. With the backend and local Supabase running, submit a valid registration and
   confirm the loading state, success toast, and automatic redirect to the new
   account’s dashboard (no `/login` stop).
8. Reload the dashboard and confirm the new session is restored.
9. Register again with the same email and confirm the inline email error.
10. Submit invalid registration data and confirm inline errors block the
    request.
11. Stop the backend and submit a valid registration form; confirm the friendly
    error toast.
12. On login, submit invalid fields and confirm inline errors block the request.
13. Submit a wrong password and confirm the inline form error.
14. Sign in as an Admin and confirm the toast and redirect to
    `/<club_id>/dashboard`.
15. Sign in as a Department Leader and confirm the redirect to
    `/<club_id>/<department_id>/dashboard`.
16. Reload after signing in and confirm the session is restored. Repeat with
    “Remember me” checked and unchecked; check `localStorage` and
    `sessionStorage` in DevTools.
17. Open a protected address while signed out and confirm the redirect to
    `/login`. Open `/login` while signed in and confirm the redirect back to the
    dashboard.
18. Click “Sign out” and confirm both storage areas are cleared and `/login`
    opens.
19. On password recovery, submit an empty email and an invalid email; confirm
    the inline errors block the request.
20. Submit a valid email and confirm the sent state and 48-second countdown.
    Confirm the backend receives `POST /auth/forgot-password`.
21. Wait for the countdown to reach zero and confirm “Resend link” appears;
    click it and confirm the countdown restarts and the endpoint is called
    again.
22. Open the recovery email link and confirm `/reset-password` loads with the
    new-password form and that the token disappears from the address bar.
23. Submit weak/mismatched passwords and confirm inline errors block the
    request. Submit a valid password and confirm the success state.
24. Sign in with the new password and confirm the old password no longer works.
25. Reopen the used/expired link and confirm the invalid state and “Request a
    new link”.
26. Toggle light/dark theme (from the app shell / theme hook) and confirm all
    auth colours update through tokens.
27. Tab through the forms and confirm labels, hints, errors and focus rings are
    visible and keyboard navigation works.

No auth controller logs payloads. Use the browser Network tab to confirm the
request bodies and targets:

| Action              | Request                        |
| ------------------- | ------------------------------ |
| Create account      | `POST /auth/register` then `POST /auth/login` |
| Sign in             | `POST /auth/login`             |
| Forgot password     | `POST /auth/forgot-password`   |
| Reset password      | `POST /auth/reset-password`    |
