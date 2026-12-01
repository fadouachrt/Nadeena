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

No external library is used: only React.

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
| `disabled` | `boolean` | `false` | Native disabled state. |
| `type` | `"button" \| "submit" \| "reset"` | `"button"` | Prevents accidental form submits: write `type="submit"` explicitly. |

Plus every native `<button>` attribute (`onClick`, `className`, `aria-label`, `ref`, ...).
Icon-only buttons need an `aria-label`.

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

The status values come from the database enums in `supabase/migrations/001_create_types.sql`.

```tsx
<StatusBadge kind="event" status="approved" />
<StatusBadge kind="task" status="in_progress" />
<StatusBadge kind="event" status="approved" label={t("approved")} />  // translated label
```

| Prop | Type | Description |
| --- | --- | --- |
| `kind` | `"event" \| "task"` | Which enum the status belongs to. |
| `status` | `EventStatus` (for `"event"`) or `TaskStatus` (for `"task"`) | TypeScript rejects a status that does not belong to the kind. |
| `label` | `ReactNode` | Replaces the default English label (for translations). |

| `event_status` | Label | Tone | | `task_status` | Label | Tone |
| --- | --- | --- | --- | --- | --- | --- |
| `suggested` | Suggested | warning | | `not_started` | Not started | neutral |
| `approved` | Approved | info | | `in_progress` | In progress | accent |
| `rejected` | Rejected | danger | | `done` | Done | success |
| `in_progress` | In progress | accent | | | | |
| `finished` | Finished | success | | | | |
| `cancelled` | Cancelled | neutral | | | | |

The text always says the status; colour only reinforces it. An unknown value (for
example a new enum value added in the database) is shown in neutral with its raw
name instead of crashing. Constants: `EVENT_STATUSES`, `TASK_STATUSES`
(exported from `shared/ui`). If an enum changes in a migration, update
`shared/ui/statuses.ts`.

## Themes and design tokens

- Colours, spacing, radius, fonts and layers are CSS variables named `--ui-*` in
  `shared/ui/styles/tokens.css`. Use them in your own CSS (`color: var(--ui-text-muted)`)
  instead of writing colour values, and your feature follows the theme automatically.
- Light is the default; dark is `<html data-theme="dark">`. Use the hook to read or change it:

  ```tsx
  const { theme, setTheme, toggleTheme } = useTheme(); // theme: "light" | "dark"
  ```

  The choice is saved in `localStorage` (`nadeena.theme`). The database also has
  `users.theme`; the Settings feature is responsible for saving the choice there
  (`applyTheme(user.theme)` applies it).
- **Department colours are not part of the kit.** They come from the database
  (`departments.calendar_color`); pass them to your own elements, for example
  `style={{ backgroundColor: department.calendar_color }}`.
- The CSS uses logical properties (`margin-inline-start`, `inset-inline-end`, ...),
  so the components already mirror correctly when a page is right-to-left.

## Accessibility

- Every field has a visible `<label>`; errors and hints are connected with `aria-describedby`; invalid fields set `aria-invalid`.
- Everything works with the keyboard; focus is always visible (`:focus-visible`).
- A loading button is disabled and `aria-busy`; the spinner is hidden from screen readers.
- Tables use real `<table>`, `<th scope="col">`, `<caption>` and `aria-sort`.
- The modal is a native `<dialog>` (focus trap, Esc, inert background) with an accessible name.
- Toasts live in a labelled region and use `role="alert"` (error, warning) or `role="status"` (success, info).
- Colours were chosen for readable contrast in both themes and are never the only signal.

## Adding or changing a component

1. Create the component in `shared/ui/` (props typed, JSDoc comments, no page-specific data).
2. Put its styles in `shared/ui/styles/<name>.css`, using only `--ui-*` tokens, and `@import` it in `shared/ui/ui.css`.
3. Export it from `shared/ui/index.ts`.
4. Add an example to the demo page and describe it in this file.
5. New dependencies are **not** added by feature authors: ask the repository setup owner (P4) through an issue.
