import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "../../app/router/Link";
import { getDevAccount } from "../../app/session";
import { Button } from "../../shared/ui/Button";
import { Field } from "../../shared/ui/Field";
import { Input } from "../../shared/ui/Input";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { useToast } from "../../shared/ui/useToast";
import { suggestEvent } from "./api";
import { formatDate } from "./shared";
import "./events.css";

interface FormState {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  requestedBudget: string;
}

const EMPTY: FormState = {
  title: "",
  description: "",
  startTime: "",
  endTime: "",
  requestedBudget: "0",
};

type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): Errors {
  const errors: Errors = {};
  const trimmedTitle = f.title.trim();
  if (!trimmedTitle) errors.title = "Enter a title.";
  else if (trimmedTitle.length > 200) errors.title = "Title must be 200 characters or fewer.";
  if (!f.startTime) errors.startTime = "Choose a start date and time.";
  if (!f.endTime) errors.endTime = "Choose an end date and time.";
  if (f.startTime && f.endTime && new Date(f.endTime) <= new Date(f.startTime)) {
    errors.endTime = "The end must be after the start.";
  }
  const budget = Number(f.requestedBudget);
  if (f.requestedBudget === "" || Number.isNaN(budget) || budget < 0) {
    errors.requestedBudget = "Enter a budget of 0 or more.";
  }
  return errors;
}

/**
 * Desktop Suggest-event page (Figma: Desktop · Create event).
 * Two-column layout with form cards on the left and live Event preview on the right.
 */
export default function SuggestEventPage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);
  const toast = useToast();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const set =
    (field: keyof FormState) =>
    (e: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  if (account.role !== "department_leader" || !account.department_id) {
    return (
      <div className="ev-page">
        <header className="ev-header">
          <div className="ev-header__row">
            <h1 className="ev-title">Suggest an event</h1>
            <Link className="ev-btn" to={`/${account.club_id}/events`}>
              Back to events
            </Link>
          </div>
          <p className="ev-subtitle">Only Department Leaders can suggest events.</p>
        </header>
      </div>
    );
  }
  const departmentId = account.department_id;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await suggestEvent(account.club_id, {
        title: form.title.trim(),
        description: form.description.trim() || null,
        start_time: new Date(form.startTime).toISOString(),
        end_time: new Date(form.endTime).toISOString(),
        requested_budget: Number(form.requestedBudget),
        department_id: departmentId,
      });
      toast.success("Event suggested. An Admin will review it.");
      setForm(EMPTY);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not suggest the event.");
    } finally {
      setSaving(false);
    }
  }

  const previewBudget = Number(form.requestedBudget);

  return (
    <div className="ev-page">
      <header className="ev-header">
        <div className="ev-header__row">
          <h1 className="ev-title">Suggest an event</h1>
          <Link className="ev-btn" to={`/${account.club_id}/events`}>
            Back to events
          </Link>
        </div>
        <p className="ev-subtitle">
          Events / New event · Propose a gathering for your department.
        </p>
      </header>

      <div className="ev-create-layout">
        <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "24px" }}>
          <section className="ev-panel">
            <h2 className="ev-panel__title">Event details</h2>

            <Input
              label="Event title"
              required
              maxLength={200}
              placeholder="Community Leadership Lab"
              value={form.title}
              onChange={set("title")}
              error={errors.title}
            />

            <Field id="event-description" label="Description" hint="Optional.">
              <textarea
                id="event-description"
                className="ui-input"
                rows={4}
                placeholder="Share the goal, format, and what members will take away."
                value={form.description}
                onChange={set("description")}
              />
            </Field>

            <div className="ev-form-row">
              <Input
                label="Starts"
                type="datetime-local"
                required
                value={form.startTime}
                onChange={set("startTime")}
                error={errors.startTime}
              />

              <Input
                label="Ends"
                type="datetime-local"
                required
                value={form.endTime}
                onChange={set("endTime")}
                error={errors.endTime}
              />
            </div>

            <Input
              label="Requested budget"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.requestedBudget}
              onChange={set("requestedBudget")}
              error={errors.requestedBudget}
            />
          </section>

          <div className="ev-header__row">
            <Link className="ev-btn" to={`/${account.club_id}/events`}>
              Cancel
            </Link>
            <Button type="submit" loading={saving}>
              Suggest event
            </Button>
          </div>
        </form>

        <aside style={{ display: "grid", gap: "20px" }}>
          <section className="ev-panel" aria-label="Event preview">
            <h2 className="ev-panel__title">Event preview</h2>
            <div>
              <StatusBadge kind="event" status="suggested" label="Suggested · Pending Admin review" />
            </div>
            <h3 className="ev-card__title" style={{ fontSize: "20px" }}>
              {form.title.trim() || "Untitled event"}
            </h3>
            <p className="ev-subtitle">
              {form.startTime ? formatDate(form.startTime) : "Start date & time"}
              {form.endTime ? ` – ${formatDate(form.endTime)}` : ""}
            </p>
            <hr className="ev-divider" />
            <p className="ev-subtitle">
              Requested budget:{" "}
              <strong>
                {Number.isNaN(previewBudget) ? "0.00" : previewBudget.toFixed(2)}
              </strong>
            </p>
          </section>

          <div className="ev-notice">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <span>
              Department Leader access · You can suggest events for your own department. An Admin will review and approve them.
            </span>
          </div>

          <section className="ev-panel">
            <h2 className="ev-panel__title">Before you submit</h2>
            <p className="ev-subtitle">
              Confirm your start and end times and estimated budget. Once approved, you can start the event and assign tasks to club members.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
