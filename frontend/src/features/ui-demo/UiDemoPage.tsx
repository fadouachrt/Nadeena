import { useState } from "react";
import type { FormEvent } from "react";
import {
  Button,
  EVENT_STATUSES,
  Input,
  Modal,
  ROLE_BADGES,
  Select,
  StatusBadge,
  TASK_STATUSES,
  Table,
  useTheme,
  useToast,
} from "../../shared/ui";
import type { SelectOption, TableColumn, TableSort } from "../../shared/ui";
import "./ui-demo.css";

// ----- Sample data (made up, only for this demo) ---------------------------

interface SampleEvent {
  id: number;
  title: string;
  budget: number;
  status: (typeof EVENT_STATUSES)[number];
}

const SAMPLE_EVENTS: SampleEvent[] = [
  { id: 1, title: "Welcome day", budget: 300, status: "approved" },
  { id: 2, title: "Workshop series", budget: 1200, status: "suggested" },
  { id: 3, title: "Spring fair", budget: 800, status: "in_progress" },
  { id: 4, title: "Alumni talk", budget: 150, status: "finished" },
  { id: 5, title: "Hackathon", budget: 2000, status: "rejected" },
  { id: 6, title: "Sports day", budget: 500, status: "cancelled" },
];

const SAMPLE_OPTIONS: SelectOption[] = [
  { value: "a", label: "Option A" },
  { value: "b", label: "Option B" },
  { value: "c", label: "Option C (disabled choice)", disabled: true },
];

// ----- Page ----------------------------------------------------------------

/** Shows every component of the UI kit and its main states. Not a real page. */
export default function UiDemoPage() {
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();

  // Button demo
  const [saving, setSaving] = useState(false);

  // Form demo
  const [name, setName] = useState("");
  const [choice, setChoice] = useState("");
  const [submitted, setSubmitted] = useState(false);

  // Modal demo
  const [modalOpen, setModalOpen] = useState(false);

  // Table demo
  const [sort, setSort] = useState<TableSort | null>({ key: "title", direction: "ascending" });
  const [loadingTable, setLoadingTable] = useState(false);

  const sortedEvents = [...SAMPLE_EVENTS].sort((a, b) => {
    if (!sort) return 0;
    const result =
      sort.key === "budget" ? a.budget - b.budget : a.title.localeCompare(b.title);
    return sort.direction === "ascending" ? result : -result;
  });

  const columns: TableColumn<SampleEvent>[] = [
    { key: "title", header: "Title", cell: (event) => event.title, sortable: true },
    { key: "status", header: "Status", cell: (event) => <StatusBadge kind="event" status={event.status} /> },
    { key: "budget", header: "Requested budget", cell: (event) => event.budget.toFixed(2), align: "end", sortable: true },
  ];

  function simulateSave() {
    setSaving(true);
    window.setTimeout(() => {
      setSaving(false);
      toast.success("Saved (simulated).");
    }, 1500);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (name.trim() && choice) toast.success("Form is valid.");
  }

  const nameError = submitted && !name.trim() ? "Name is required." : undefined;
  const choiceError = submitted && !choice ? "Please choose an option." : undefined;

  return (
    <div className="ui-demo">
      <header className="ui-demo__header">
        <div>
          <h1 className="ui-demo__title">UI kit demo</h1>
          <p className="ui-demo__lead">Shared components and their main states. Not part of the application.</p>
        </div>
        <Button variant="secondary" onClick={toggleTheme}>
          Theme: {theme} (switch)
        </Button>
      </header>

      <section className="ui-demo__section" aria-labelledby="demo-button">
        <h2 id="demo-button">Button</h2>
        <h3>Variants</h3>
        <div className="ui-demo__row">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="ghost">Ghost</Button>
        </div>
        <h3>Sizes</h3>
        <div className="ui-demo__row">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
        <h3>With an icon, and full width</h3>
        <div className="ui-demo__stack">
          <div className="ui-demo__row">
            <Button>
              <span aria-hidden="true">+</span> Add member
            </Button>
            <Button variant="secondary">Cancel</Button>
            <Button variant="danger">Delete</Button>
          </div>
          <Button fullWidth size="lg">
            Full width, large
          </Button>
        </div>
        <h3>States</h3>
        <div className="ui-demo__row">
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
          <Button variant="secondary" loading>
            Loading
          </Button>
          <Button variant="secondary" disabled>
            Disabled secondary
          </Button>
          <Button loading={saving} onClick={simulateSave}>
            Click to simulate a save
          </Button>
        </div>
      </section>

      <section className="ui-demo__section" aria-labelledby="demo-form">
        <h2 id="demo-form">Input and Select</h2>
        <div className="ui-demo__grid">
          <Input label="Normal" placeholder="Placeholder text" hint="Help text under the field." />
          <Input label="Required" required placeholder="Required field" />
          <Input label="With an error" defaultValue="wrong value" error="This value is not valid." />
          <Input label="Disabled" disabled defaultValue="Cannot edit" />
          <Select label="Normal" options={SAMPLE_OPTIONS} placeholder="Choose an option" hint="Native select." />
          <Select label="With an error" options={SAMPLE_OPTIONS} placeholder="Choose an option" error="Please choose an option." />
          <Select label="Disabled" options={SAMPLE_OPTIONS} defaultValue="a" disabled />
        </div>

        <h3>Small form with validation</h3>
        <form className="ui-demo__stack" onSubmit={handleSubmit} noValidate>
          <Input
            label="Name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={nameError}
          />
          <Select
            label="Choice"
            required
            options={SAMPLE_OPTIONS}
            placeholder="Choose an option"
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
            error={choiceError}
          />
          <div className="ui-demo__row">
            <Button type="submit">Validate</Button>
            <Button
              variant="ghost"
              onClick={() => {
                setName("");
                setChoice("");
                setSubmitted(false);
              }}
            >
              Reset
            </Button>
          </div>
        </form>
      </section>

      <section className="ui-demo__section" aria-labelledby="demo-table">
        <h2 id="demo-table">Table</h2>
        <h3>With data and sorting (the parent sorts the rows)</h3>
        <Table
          caption="Sample events"
          columns={columns}
          rows={sortedEvents}
          getRowKey={(event) => event.id}
          sort={sort}
          onSortChange={setSort}
        />
        <h3>Empty and loading states</h3>
        <div className="ui-demo__stack">
          <Table
            caption="Empty table"
            columns={columns}
            rows={[]}
            getRowKey={(event) => event.id}
            emptyMessage="No events yet."
          />
          <Table
            caption="Loading table"
            columns={columns}
            rows={SAMPLE_EVENTS}
            getRowKey={(event) => event.id}
            loading={loadingTable}
          />
          <div className="ui-demo__row">
            <Button size="sm" variant="secondary" onClick={() => setLoadingTable((value) => !value)}>
              {loadingTable ? "Stop loading" : "Show loading state"}
            </Button>
          </div>
        </div>
      </section>

      <section className="ui-demo__section" aria-labelledby="demo-modal">
        <h2 id="demo-modal">Modal</h2>
        <p>Closes with Esc, the × button, the Cancel button or a click on the backdrop.</p>
        <Button onClick={() => setModalOpen(true)}>Open modal</Button>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Delete this item?"
          description="This is only a demonstration."
          footer={
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setModalOpen(false);
                  toast.warning("Item deleted (simulated).");
                }}
              >
                Delete
              </Button>
            </>
          }
        >
          <Input label="Type a reason (optional)" />
        </Modal>
      </section>

      <section className="ui-demo__section" aria-labelledby="demo-toast">
        <h2 id="demo-toast">Toast</h2>
        <div className="ui-demo__row">
          <Button variant="secondary" onClick={() => toast.success("Changes saved.")}>
            Success
          </Button>
          <Button variant="secondary" onClick={() => toast.error("Something went wrong.", { title: "Error" })}>
            Error
          </Button>
          <Button variant="secondary" onClick={() => toast.warning("Check the budget before approving.")}>
            Warning
          </Button>
          <Button variant="secondary" onClick={() => toast.info("A new version is available.")}>
            Info
          </Button>
          <Button variant="ghost" onClick={() => toast.info("I stay until closed.", { duration: 0 })}>
            Persistent
          </Button>
        </div>
      </section>

      <section className="ui-demo__section" aria-labelledby="demo-badge">
        <h2 id="demo-badge">StatusBadge</h2>
        <h3>Event statuses (event_status)</h3>
        <div className="ui-demo__row">
          {EVENT_STATUSES.map((status) => (
            <StatusBadge key={status} kind="event" status={status} />
          ))}
        </div>
        <h3>Task statuses (task_status)</h3>
        <div className="ui-demo__row">
          {TASK_STATUSES.map((status) => (
            <StatusBadge key={status} kind="task" status={status} />
          ))}
        </div>
        <h3>Roles</h3>
        <div className="ui-demo__row">
          {ROLE_BADGES.map((role) => (
            <StatusBadge key={role} kind="role" status={role} />
          ))}
        </div>
        <h3>Custom (translated) label</h3>
        <div className="ui-demo__row">
          <StatusBadge kind="event" status="approved" label="Approuvé" />
        </div>
      </section>
    </div>
  );
}
