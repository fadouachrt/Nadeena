# Authentication screens (`features/auth`)

The `frontend/src/features/auth` feature contains the public authentication
screens: **Sign in**, **Create account**, and **Password recovery**. The pages
follow the designs in `docs/auth/Desktop · *.png` / `.pdf`.

Registration and login are connected to the backend. The Create account screen
validates the form, calls `POST /auth/register`, and redirects to sign in after
success. The Sign in screen validates the form, calls `POST /auth/login`, stores
the returned session, and opens the dashboard for the account's role. Password
recovery is still UI-only: it does not send email or have a reset-link page yet.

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

All three routes are public: they have no `roles` property and they do not appear
in the sidebar. `AppShell` redirects signed-in users away from the auth pages and
sends signed-out users to `/login` when they open an app page.

## Folder map

```text
frontend/src/features/auth/
├── routes.tsx                          route registration for the feature
├── accountContext.ts                   role/account types + P1 stub (not used by these screens yet)
├── AuthProvider.tsx                    session context: restore/save/clear login state
├── api.ts                              HTTP calls and types for the auth backend
├── components/
│   ├── AuthBanner.tsx                  shared left-side brand panel
│   └── SignOutButton.tsx               top-bar action that clears the session
├── controllers/
│   ├── useLoginController.ts           login validation, API call, session, redirect
│   ├── useRegisterController.ts        registration validation, API call, redirect
│   └── usePasswordRecoveryController.ts
│                                       recovery form/sent state + resend countdown
├── pages/
│   ├── LoginPage.tsx                   connects login controller to LoginView
│   ├── RegisterPage.tsx                connects registration controller to RegisterView
│   └── PasswordRecoveryPage.tsx        connects recovery controller to PasswordRecoveryView
└── views/
    ├── LoginView.tsx                   login UI + form value types
    ├── RegisterView.tsx                registration UI + form value types
    └── PasswordRecoveryView.tsx        recovery UI + form value types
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
- The route ids are `login`, `register`, and `forgot-password`. Route ids must
  be unique across the whole app.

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
- API calls and navigation;
- temporary `console.log` calls (recovery only).

They are plain React hooks. Replacing a temporary action with a real API call
does not require changing the view.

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
registration: validate, call API, set errors/isSubmitting, navigate
login: validate, call API, store session, navigate
recovery (temporary): console.log(...)
```

All forms use `noValidate` and call `preventDefault()`. Native HTML validation
is therefore disabled; validation must be implemented in the controllers. The
`required` attributes are still present for semantics and accessibility.

## The shared banner

`components/AuthBanner.tsx` is the left-side brand panel used by all three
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
- On success, the controller shows an “Account created” toast and navigates to
  `/login`.
- A `409` response sets an inline error on `email`; other request failures show
  an error toast.
- “Sign in” navigates to `/login`.
- Registration does not sign the user in automatically because the endpoint
  does not return session tokens.

**Registration API**

- HTTP code lives in `features/auth/api.ts`.
- `registerAccount()` sends the snake_case body to `POST /auth/register`.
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

- Registration does not create a session or sign the user in automatically; it
  redirects to `/login`.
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
isSubmitting: false;
status: "form";
secondsLeft: 0;
```

**Behaviour**

Submitting the form:

1. If `values.email.trim()` is empty, sets
   `errors.email = "Enter the email linked to your account."` and stays on the
   form.
2. Otherwise clears errors.
3. Sets `secondsLeft` to `48`.
4. Switches `status` to `"sent"`.
5. Logs `Password reset requested for <email>`.

Confirmation state:

- Shows the submitted email in the message: “If an account exists for
  `<email>`, a password reset link has been sent.”
- Shows “Resend in 00:48” while the countdown is above zero.
- When the countdown reaches zero, shows the “Resend link” button.
- Resending sets `secondsLeft` back to `48` and logs “Clicked on Resend link”.
  The controller also guards against resending while `secondsLeft > 0`, even
  though the button is hidden during that time.
- “Back to sign in” logs a message and navigates to `/login`.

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

- Only an empty-email check exists. The email format is not validated.
- No email is actually sent.
- The 30-minute expiry text and 48-second resend delay are UI-only values.
- No route exists yet for the reset link landing page / new-password form.
- `isSubmitting` is always `false`.

## Navigation map

```text
                 “Create an account”
   /login ───────────────────────────────▶ /register
     │  ◀───────────────────────────────┘
     │            “Sign in”

     │ “Forgot password?”
     ▼
 /forgot-password
     │
     │ “Back to sign in”
     └──────────────────────────────────▶ /login
```

- Navigation is done with `useNavigate()` from
  `app/router/useRouter`, so it stays inside the SPA.
- The links are `<button>` elements, not `<a>` or `Link`, because they trigger
  actions/navigation from a form page. They are keyboard accessible.
- Successful registration navigates to `/login`; successful sign-in navigates
  to the account's dashboard; password-reset submission still does not navigate.

## Controller contracts

Each controller returns a typed object consumed by its page. Common fields:

| Field               | Type                             | Meaning                                                         |
| ------------------- | -------------------------------- | --------------------------------------------------------------- |
| `values`            | screen-specific form values      | Current field values.                                           |
| `errors`            | `Partial<Record<Field, string>>` | Validation messages per field.                                  |
| `formError`         | `string`                         | Server error for the whole form (login only).                   |
| `isSubmitting`      | `boolean`                        | Drives the loading button; login and registration set it during the API call. |
| `handleFieldChange` | generic function                 | Updates one field and keeps the other values.                   |

Screen-specific additions:

| Controller                      | Extra fields / handlers                                                       |
| ------------------------------- | ----------------------------------------------------------------------------- |
| `useLoginController`            | `formError`, `handleSubmit`, `handleCreateAccount`, `handleForgotPassword`    |
| `useRegisterController`         | `handleSubmit`, `handleSignIn`                                                |
| `usePasswordRecoveryController` | `status`, `secondsLeft`, `handleSubmit`, `handleResend`, `handleBackToSignIn` |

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
- Login and registration call the backend. Login stores the returned session in
  `AuthProvider`, which restores it on reload and clears it on sign-out.
- “Remember me” chooses `localStorage`; otherwise the session uses
  `sessionStorage`. Expired stored sessions are discarded on load.
- The recovery countdown uses `window.setInterval` inside `useEffect` and clears
  it on cleanup, so StrictMode double-mounting in development does not leave
  duplicate intervals behind.
- Login and registration set `isSubmitting` while the API call runs, then either
  set errors or navigate.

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
   - For temporary UI work, log actions with `console.log`.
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

The controllers are the integration point. The views should not need layout
changes.

Recommended steps for each controller:

1. Replace the `console.log` with a real service/API call.
2. Set `isSubmitting = true` before the call.
3. On success, navigate to the appropriate app page or show the recovery
   confirmation state.
4. On failure, set `errors` using the same field names the views already read,
   or add a form-level error if needed.
5. Use `try/finally` so `isSubmitting` is reset even when the request fails.
6. Remove temporary logs that print passwords or full payloads.

Specific work still needed:

- **Login:** connected to `POST /auth/login` with validation, session storage,
  remember-me persistence, dashboard redirect, and sign-out. Token refresh is
  still pending.
- **Registration:** connected to `POST /auth/register` with full client
  validation, loading state, duplicate-email handling, success toast, and a
  redirect to login. Auto-login/session wiring remains.
- **Password recovery:** validate email format, call the reset endpoint, and
  add the route/page that handles the emailed reset link and sets a new
  password.
- **Legal links:** replace the terms/privacy text with real links.
- **Route protection:** the app now redirects signed-out users away from app
  pages, but client-side routing is not security. The backend must enforce
  access, and the full role-based route guard remains a later task.
- **API authorization:** attach the stored access token to protected API calls
  when those features are wired to the session.

## Current limitations

Summary of what is intentionally temporary:

- Login and registration are connected; password recovery is still UI-only.
- There is a shared session and basic signed-in/signed-out gate, but no full
  role-based route guard or authorization wiring yet.
- Token refresh is not implemented; expired stored sessions are cleared on load.
- Password recovery only checks for an empty email and does not send an email or
  have a reset-link page.
- Registration does not auto-login; it redirects to `/login`.
- Terms/privacy links and support contact are not real links.
- The events feature still uses its development identity and does not attach the
  access token.
- The password checklist is informational while typing; rules are enforced on
  registration submit.
- `accountContext.ts` is present but not wired into these screens.

## Verifying the feature

Build and type-check:

```bash
cd frontend
npm run build
```

Manual checks:

1. Open `/login`, `/register`, and `/forgot-password` directly.
2. Confirm the sidebar and top bar are absent on all three pages.
3. Confirm the banner is hidden on narrow screens and visible from `lg`.
4. Use each cross-link:
   - login → register;
   - login → forgot password;
   - register → login;
   - forgot password → login.
5. Type into each field and confirm values stay in the form.
6. Toggle password visibility on login.
7. With the backend and local Supabase running, submit a valid registration and
   confirm the loading state, success toast, and redirect to `/login`.
8. Register again with the same email and confirm the inline email error.
9. Submit invalid registration data and confirm inline errors block the
   request.
10. Stop the backend and submit a valid registration form; confirm the friendly
    error toast.
11. On login, submit invalid fields and confirm inline errors block the request.
12. Submit a wrong password and confirm the inline form error.
13. Sign in as an Admin and confirm the toast and redirect to
    `/<club_id>/dashboard`.
14. Sign in as a Department Leader and confirm the redirect to
    `/<club_id>/<department_id>/dashboard`.
15. Reload after signing in and confirm the session is restored. Repeat with
    “Remember me” checked and unchecked; check `localStorage` and
    `sessionStorage` in DevTools.
16. Open a protected address while signed out and confirm the redirect to
    `/login`. Open `/login` while signed in and confirm the redirect back to the
    dashboard.
17. Click “Sign out” and confirm both storage areas are cleared and `/login`
    opens.
18. On password recovery, submit an empty email and confirm the inline error.
19. Submit a non-empty email and confirm the sent state and 48-second
    countdown.
20. Wait for the countdown to reach zero and confirm “Resend link” appears;
    click it and confirm the countdown restarts.
21. Toggle light/dark theme (from the app shell / theme hook) and confirm all
    auth colours update through tokens.
22. Tab through the forms and confirm labels, hints, errors and focus rings are
    visible and keyboard navigation works.

Registration and login no longer log the payload. Use the browser Network tab to
confirm the request bodies and targets (`POST /auth/register`,
`POST /auth/login`).

Expected temporary console messages for password recovery:

| Action                     | Message                                |
| -------------------------- | -------------------------------------- |
| Recovery submit            | `Password reset requested for <email>` |
| Recovery “Resend link”     | `Clicked on Resend link`               |
| Recovery “Back to sign in” | `Clicked on Back to sign in`           |
