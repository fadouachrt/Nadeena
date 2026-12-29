# Nadeena UI kit (P3-02)

Reusable React + TypeScript components shared by every feature. They live in
`frontend/src/shared/ui/`. **Use them instead of writing new buttons, inputs,
tables, etc. in a feature**, so the whole app looks and behaves the same.

- [Setup](#setup)
- [Demo page](#demo-page)
- [Components](#components): [Button](#button) · [Input](#input) · [Select](#select) · [Table](#table) · [Modal](#modal) · [Toast](#toast) · [StatusBadge](#statusbadge)
- [Themes and design tokens](#themes-and-design-tokens)
- [Accessibility](#accessibility)
- [Adding or changing a component](#adding-or-changing-a-component)

## Setup

Everything is imported from the kit's entry point:

```tsx
import { Button, Input, Select, Table, Modal, StatusBadge, useToast } from "../shared/ui";
```

The kit needs two things in `src/main.tsx` (already done):

1. `import "./shared/ui/ui.css"` — loads the design tokens and all component styles (once).
2. `initTheme()` — applies the saved light/dark theme before the first render.

`<ToastProvider>` must wrap the part of the app that shows toasts (it wraps the whole app in `App.tsx`).

No external library is used: only React. The font (Inter) is a file in `frontend/public/fonts/`
(not an npm package), loaded by `shared/ui/styles/fonts.css`.

**Design reference:** the look follows the approved design "UI kit · reusable primitives"
(colours, 28/20/14/12/11 type scale, 8px controls, 12px cards). See
[Design reference and differences](#design-reference-and-differences).

## Demo page

`frontend/src/features/ui-demo/UiDemoPage.tsx` shows every component and its
main states (variants, sizes, disabled, loading, error, empty, light/dark).

```bash
cd frontend
npm run dev
```

Then open <http://localhost:5173/ui-demo>. The page is registered only in
development (`import.meta.env.DEV`), so it is not part of the production build.
It is a demonstration, not a real screen.

## Components

All components accept the native attributes of the element they wrap
(`className`, `id`, `aria-*`, `data-*`, event handlers, ...), except where noted.

### Button

```tsx
<Button variant="primary" size="md" onClick={save}>Save</Button>
<Button variant="danger" size="sm" onClick={remove}>Delete</Button>
<Button type="submit" loading={isSaving}>Save</Button>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `"primary" \| "secondary" \| "danger" \| "ghost"` | `"primary"` | Visual style. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Size. |
| `loading` | `boolean` | `false` | Shows a spinner, blocks clicks and form submission, keeps the children visible, sets `aria-busy`. |
| `fullWidth` | `boolean` | `false` | Makes the button as wide as its container. |
| `disabled` | `boolean` | `false` | Native disabled state. |
| `type` | `"button" \| "submit" \| "reset"` | `"button"` | Prevents accidental form submits: write `type="submit"` explicitly. |

Plus every native `<button>` attribute (`onClick`, `className`, `aria-label`, `ref`, ...).
Icon-only buttons need an `aria-label`.

Look (from the design): `primary` is indigo with white text; `secondary` is white with a light
border; `danger` is a light red fill with red text (not a solid red); `ghost` has no background.
`disabled` and `loading` both use the light grey fill of the design. Heights: `sm` 32px,
`md` 40px, `lg` 48px; radius 8px. An icon can be placed before the text inside the children.

### Input

```tsx
<Input label="Email" type="email" required hint="We never share it." />
<Input label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — (required) | Visible label, linked to the field. |
| `hint` | `ReactNode` | — | Help text under the field. |
| `error` | `ReactNode` | — | Validation message. Sets `aria-invalid`, is linked with `aria-describedby`, replaces the hint. |
| `required` | `boolean` | — | Native `required` + a `*` after the label. |
| `fieldClassName` | `string` | — | Class on the wrapper (`className` is on the `<input>`). |

Plus every native `<input>` attribute (`type`, `value`, `onChange`, `placeholder`, `disabled`, ...).
An `id` is generated automatically if you do not pass one.

Look (from the design): 44px high, 1px light border, 8px radius; a 2px indigo border when focused;
a red border and a red message on error; a light grey fill when disabled. `Select` looks the same.

### Select

```tsx
const options = [
  { value: "dept-1", label: "Logistics" },
  { value: "dept-2", label: "Marketing" },
];

<Select label="Department" options={options} placeholder="Choose a department"
        value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} error={errors.department} />
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — (required) | Visible label. |
| `options` | `{ value: string; label: string; disabled?: boolean }[]` | — (required) | The choices. Build them from your data; do not hardcode business values in the kit. |
| `placeholder` | `string` | — | Adds an empty first choice with this text. |
| `hint`, `error`, `required`, `fieldClassName` | | | Same as `Input`. |

Plus every native `<select>` attribute (`value`, `defaultValue`, `onChange`, `disabled`, ...).
It is a native `<select>`, so it works with the keyboard, on mobile and with screen readers.

### Table

```tsx
const columns: TableColumn<Member>[] = [
  { key: "name", header: "Name", cell: (m) => m.full_name, sortable: true },
  { key: "dept", header: "Department", cell: (m) => m.department_name },
  { key: "age", header: "Age", cell: (m) => m.age, align: "end" },
];

<Table caption="Members" columns={columns} rows={members} getRowKey={(m) => m.id}
       sort={sort} onSortChange={setSort} emptyMessage="No members yet." loading={isLoading} />
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `columns` | `TableColumn<Row>[]` | — (required) | `{ key, header, cell(row), align?, sortable? }`. |
| `rows` | `Row[]` | — (required) | The data. |
| `getRowKey` | `(row, index) => string \| number` | — (required) | Unique, stable key (usually the row id). |
| `caption` | `ReactNode` | — | Title of the table. |
| `hideCaption` | `boolean` | `false` | Hide the caption visually but keep it for screen readers. |
| `ariaLabel` | `string` | `"Data table"` | Name of the scrollable area when there is no caption. |
| `emptyMessage` | `ReactNode` | `"No data to display."` | Shown when `rows` is empty. |
| `loading` / `loadingMessage` | `boolean` / `ReactNode` | `false` / `"Loading…"` | Replaces the rows with a loading message. |
| `sort` / `onSortChange` | `TableSort \| null` / `(sort) => void` | — | Controlled sorting: `{ key, direction: "ascending" \| "descending" }`. |

**The table does not sort the data.** It shows the sort state and calls
`onSortChange`; the parent sorts `rows` (or asks the API to). Wide tables
scroll sideways inside their own box and can be scrolled with the keyboard.

### Modal

```tsx
const [open, setOpen] = useState(false);

<Modal open={open} onClose={() => setOpen(false)} title="Remove member"
       description="This cannot be undone."
       footer={<>
         <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
         <Button variant="danger" onClick={confirm}>Remove</Button>
       </>}>
  Are you sure you want to remove this member?
</Modal>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | — (required) | You own the state. |
| `onClose` | `() => void` | — (required) | Called on Esc, the × button, or a backdrop click. Set `open` to `false` in it. |
| `title` | `ReactNode` | — (required) | Names the dialog for screen readers. |
| `description` | `ReactNode` | — | Short text under the title. |
| `children` | `ReactNode` | — | Content. Only mounted while open, so forms start fresh each time. |
| `footer` | `ReactNode` | — | Action buttons. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Width. |
| `closeOnBackdropClick` | `boolean` | `true` | Close when the dark area is clicked. |
| `closeLabel` | `string` | `"Close"` | Accessible name of the × button (translate it). |

Built on the native `<dialog>` element: the browser traps the focus inside, makes the page behind inert and handles Esc.

### Toast

Wrap the app once in `<ToastProvider>`, then use the hook anywhere below it:

```tsx
const toast = useToast();

toast.success("Member saved.");
toast.error("Could not save the event.", { title: "Error" });
toast.warning("Budget exceeds the request.");
toast.info("Invitation link copied.", { duration: 0 }); // stays until closed
```

| `useToast()` method | Description |
| --- | --- |
| `success(message, options?)`, `error(...)`, `warning(...)`, `info(...)` | Show a toast. Returns its id. |
| `show(tone, message, options?)` | Same, with the tone as the first argument. |
| `dismiss(id)` / `dismissAll()` | Remove one / all toasts. |

`options`: `{ title?: string; duration?: number }` (milliseconds; `0` = stays until closed).
Default duration: 5 s for success/info, 8 s for error/warning. The timer pauses while the
toast is hovered or focused.

`<ToastProvider>` props: `maxToasts` (default `5`), `regionLabel` (default `"Notifications"`), `closeLabel` (default `"Dismiss notification"`).
Errors and warnings are announced to screen readers as alerts, the others politely.

### StatusBadge

The values come from the database enums in `supabase/migrations/001_create_types.sql`
(`event_status`, `task_status`, `account_role`); the look comes from the design.

```tsx
<StatusBadge kind="event" status="approved" />
<StatusBadge kind="task" status="in_progress" />
<StatusBadge kind="role" status="department_leader" />
<StatusBadge kind="event" status="approved" label={t("approved")} />  // translated label
```

| Prop | Type | Description |
| --- | --- | --- |
| `kind` | `"event" \| "task" \| "role"` | Which enum the value belongs to. |
| `status` | `EventStatus`, `TaskStatus` or `RoleBadge` (depending on `kind`) | TypeScript rejects a value that does not belong to the kind. |
| `label` | `ReactNode` | Replaces the default English label (for translations). |

| `event_status` | Label | Tone | | `task_status` | Label | Tone | | role | Label | Tone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `suggested` | Suggested | warning | | `not_started` | To Do | neutral | | `admin` | Admin | accent |
| `approved` | Approved | success | | `in_progress` | In Progress | accent | | `department_leader` | Department leader | accent |
| `rejected` | Rejected | danger | | `done` | Completed | success | | `member` | Member | neutral |
| `in_progress` | In progress | accent | | | | | | | | |
| `finished` | Finished | neutral | | | | | | | | |
| `cancelled` | Cancelled | neutral | | | | | | | | |

Tones: `neutral` (grey), `accent` (indigo), `success` (green), `warning` (amber), `danger` (red).
A badge is a small rounded rectangle with 11px semibold text. The text always says the status;
colour only reinforces it. An unknown value (for example a new enum value added in the database)
is shown in neutral with its raw name instead of crashing. Constants: `EVENT_STATUSES`,
`TASK_STATUSES`, `ROLE_BADGES` (exported from `shared/ui`). If an enum changes in a migration,
update `shared/ui/statuses.ts`.

## Themes and design tokens

- Colours, type sizes, spacing, radii and layers are CSS variables named `--ui-*` in
  `shared/ui/styles/tokens.css`. Use them in your own CSS (`color: var(--ui-text-muted)`)
  instead of writing values, and your feature follows the theme automatically.
- Main tokens (light theme, from the design):

  | Token | Value | Use |
  | --- | --- | --- |
  | `--ui-primary` / `--ui-primary-tint` | `#5355D9` / `#EFEFFE` | actions, active menu item, role badges |
  | `--ui-bg` / `--ui-surface` | `#F6F7FB` / `#FFFFFF` | page background ("Canvas") / cards, inputs |
  | `--ui-text` / `--ui-text-muted` | `#202536` / `#62697A` | text |
  | `--ui-border` | `#E7EAF1` | borders |
  | `--ui-success`, `--ui-warning`, `--ui-danger` | `#218365`, `#AC701A`, `#CC4B58` | fills, borders, icons (with `-tint` backgrounds) |
  | `--ui-text-xl` … `--ui-text-xs` | 28 / 20 / 14 (`md`, body) / 13 (`label`) / 12 (`sm`) / 11px (`xs`) | type scale |
  | `--ui-radius-md` / `--ui-radius-lg` | 8px / 12px | controls / cards |

- **Text colours use the `-text` tokens** (`--ui-danger-text`, `--ui-success-text`,
  `--ui-warning-text`, `--ui-text-muted`): they are a few percent darker than the swatches of the
  design so that text reaches the WCAG AA contrast of 4.5:1. Use the plain tokens for fills,
  borders and icons only.
- Light is the default; dark is `<html data-theme="dark">`. The design only shows the light
  theme, so the dark palette is derived from the same hues. Use the hook to read or change it:

  ```tsx
  const { theme, setTheme, toggleTheme } = useTheme(); // theme: "light" | "dark"
  ```

  The choice is saved in `localStorage` (`nadeena.theme`). The database also has
  `users.theme`; the Settings feature is responsible for saving the choice there
  (`applyTheme(user.theme)` applies it).
- **Font:** Inter, self-hosted (`public/fonts/inter-latin-wght-normal.woff2`, SIL Open Font
  License). It covers English and French. Arabic text uses the fallback fonts of `--ui-font`
  until the language feature adds an Arabic font.
- **Department colours are not part of the kit.** They come from the database
  (`departments.calendar_color`); pass them to your own elements, for example
  `style={{ backgroundColor: department.calendar_color }}`.
- The CSS uses logical properties (`margin-inline-start`, `inset-inline-end`, ...),
  so the components already mirror correctly when a page is right-to-left.

## Design reference and differences

The kit follows the "UI kit · reusable primitives" design. What is **not** taken directly from it:

- **Derived, no design exists:** Modal (card style: 12px radius, 24px padding, 20px title), Table
  (taken from the members directory screen: uppercase 11px muted headers, 1px row lines), Toast
  (the design's "Notification" card: tinted background + round icon; the success and warning tints
  are derived from the palette), the dark theme, and the sort arrows.
- **Design items that are not in this kit** (they belong to other tasks): search field with icon,
  menu item (P3-03), stat card (dashboards, P3-06), task card, notification list, member row, avatar
  initials, tabs, pagination.
- **Design vs database:** the design's task board has four columns ("To Do, In Progress,
  **Under Review**, Completed") and priority badges (High/Medium/Low), but `task_status` has only
  `not_started`, `in_progress`, `done` and tasks have no priority column. The kit follows the
  database; the design's labels are used for the three existing values. The design also writes
  "Admin / President"; the role badge for `admin` says "Admin".
- **Input borders:** the design's light border (`#E7EAF1`) has a contrast of about 1.2:1 against
  white, below the 3:1 WCAG recommends for field boundaries. It is kept to match the design; the
  focused field gets a clear 2px indigo border.

## Accessibility

- Every field has a visible `<label>`; errors and hints are connected with `aria-describedby`; invalid fields set `aria-invalid`.
- Everything works with the keyboard; focus is always visible (`:focus-visible`).
- A loading button is disabled and `aria-busy`; the spinner is hidden from screen readers.
- Tables use real `<table>`, `<th scope="col">`, `<caption>` and `aria-sort`.
- The modal is a native `<dialog>` (focus trap, Esc, inert background) with an accessible name.
- Toasts live in a labelled region and use `role="alert"` (error, warning) or `role="status"` (success, info).
- Text colours reach 4.5:1 in both themes (checked on every text/background token pair); colour is never the only signal.

## Adding or changing a component

1. Create the component in `shared/ui/` (props typed, JSDoc comments, no page-specific data).
2. Put its styles in `shared/ui/styles/<name>.css`, using only `--ui-*` tokens, and `@import` it in `shared/ui/ui.css`.
3. Export it from `shared/ui/index.ts`.
4. Add an example to the demo page and describe it in this file.
5. New dependencies are **not** added by feature authors: ask the repository setup owner (P4) through an issue.
